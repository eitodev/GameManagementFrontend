import { useCallback, useEffect, useMemo, useState } from 'react'

export type PendingAssetKind = 'inventory' | 'currency'
export type PendingAssetAction = 'grant' | 'remove' | 'adjust'
export type PendingAssetStatus = 'submitting' | 'unknown'
export type AssetMutationErrorClass = 'unknown' | 'conflict' | 'auth' | 'rejected'

export type PendingAssetOperation = {
  schemaVersion: 1
  operationId: string
  adminKey: string
  adminId: string
  adminUsername: string
  playerId: string
  playerName: string
  playerCode: string
  kind: PendingAssetKind
  assetId: string
  assetName: string
  assetCode: string
  action: PendingAssetAction
  amount: number
  delta: number
  beforeQuantity: number
  targetQuantity: number
  reason: string
  endpoint: string
  body: Record<string, string | number>
  createdAt: string
  updatedAt: string
  expiresAt: string
  status: PendingAssetStatus
  attempts: number
  lastErrorStatus: number | null
  lastErrorMessage: string
}

export type AbandonedAssetOperation = PendingAssetOperation & {
  abandonReason: string
  abandonedAt: string
}

export type PendingOperationEnvelope = {
  version: 1
  operations: PendingAssetOperation[]
  abandoned: AbandonedAssetOperation[]
}

export type PendingStorageLike = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
  removeItem: (key: string) => void
}

export type PendingLoadResult = {
  envelope: PendingOperationEnvelope
  corrupt: boolean
  storageAvailable: boolean
  warning: string
}

export type PendingSaveResult = {
  ok: boolean
  persisted: boolean
  operations: PendingAssetOperation[]
  warning: string
  conflict?: PendingAssetOperation
}

export const PENDING_ASSET_OPERATIONS_KEY = 'game-ops.pending-asset-operations.v1'
export const PENDING_ASSET_OPERATIONS_EVENT = 'game-ops-pending-asset-operations-changed'
export const PENDING_ASSET_OPERATION_TTL_MS = 7 * 24 * 60 * 60 * 1000

const emptyEnvelope = (): PendingOperationEnvelope => ({ version: 1, operations: [], abandoned: [] })

let memoryEnvelope = emptyEnvelope()
let memoryOnly = false
let memoryWarning = ''
let corruptWarning = ''

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function validBody(value: unknown): value is Record<string, string | number> {
  return isRecord(value) && Object.values(value).every((entry) => isString(entry) || isFiniteNumber(entry))
}

function validOperation(value: unknown): value is PendingAssetOperation {
  if (!isRecord(value)) return false
  return value.schemaVersion === 1
    && isString(value.operationId) && Boolean(value.operationId)
    && isString(value.adminKey) && Boolean(value.adminKey)
    && isString(value.adminId)
    && isString(value.adminUsername)
    && isString(value.playerId) && Boolean(value.playerId)
    && isString(value.playerName)
    && isString(value.playerCode)
    && (value.kind === 'inventory' || value.kind === 'currency')
    && isString(value.assetId) && Boolean(value.assetId)
    && isString(value.assetName)
    && isString(value.assetCode)
    && (value.action === 'grant' || value.action === 'remove' || value.action === 'adjust')
    && isFiniteNumber(value.amount)
    && isFiniteNumber(value.delta)
    && isFiniteNumber(value.beforeQuantity)
    && isFiniteNumber(value.targetQuantity)
    && isString(value.reason)
    && isString(value.endpoint) && value.endpoint.startsWith('/players/')
    && validBody(value.body)
    && value.body.operation_id === value.operationId
    && isString(value.createdAt) && !Number.isNaN(Date.parse(value.createdAt))
    && isString(value.updatedAt) && !Number.isNaN(Date.parse(value.updatedAt))
    && isString(value.expiresAt) && !Number.isNaN(Date.parse(value.expiresAt))
    && (value.status === 'submitting' || value.status === 'unknown')
    && isFiniteNumber(value.attempts)
    && (value.lastErrorStatus === null || isFiniteNumber(value.lastErrorStatus))
    && isString(value.lastErrorMessage)
}

function validAbandoned(value: unknown): value is AbandonedAssetOperation {
  if (!isRecord(value) || !validOperation(value)) return false
  const record = value as Record<string, unknown>
  return isString(record.abandonReason)
    && Boolean(record.abandonReason.trim())
    && isString(record.abandonedAt)
    && !Number.isNaN(Date.parse(record.abandonedAt))
}

export function adminPartitionKey(admin: { id?: string; username?: string } | null | undefined): string {
  if (!admin) return ''
  return admin.id?.trim() || admin.username?.trim() || ''
}

export function pendingOperationExpiry(createdAt: string): string {
  const created = Date.parse(createdAt)
  return new Date((Number.isNaN(created) ? Date.now() : created) + PENDING_ASSET_OPERATION_TTL_MS).toISOString()
}

export function isPendingOperationExpired(operation: PendingAssetOperation, now = Date.now()): boolean {
  const expires = Date.parse(operation.expiresAt)
  return !Number.isNaN(expires) && expires <= now
}

export function classifyAssetMutationError(status: number | null | undefined): AssetMutationErrorClass {
  if (status === 401) return 'auth'
  if (status === 409) return 'conflict'
  if (status === null || status === undefined || status === 0 || status >= 500) return 'unknown'
  if (status >= 400 && status < 500) return 'rejected'
  return 'unknown'
}

export function pendingLockKey(operation: Pick<PendingAssetOperation, 'adminKey' | 'playerId' | 'kind' | 'assetId'>): string {
  return [operation.adminKey, operation.playerId, operation.kind, operation.assetId].join('\u0000')
}

export function sortPendingOperations(operations: PendingAssetOperation[]): PendingAssetOperation[] {
  return [...operations].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.operationId.localeCompare(b.operationId))
}

export function findPendingForAsset(
  operations: PendingAssetOperation[],
  playerId: string,
  kind: PendingAssetKind,
  assetId: string,
): PendingAssetOperation | undefined {
  return sortPendingOperations(operations).find((operation) => (
    operation.playerId === playerId && operation.kind === kind && operation.assetId === assetId
  ))
}

export function findPendingForPlayer(
  operations: PendingAssetOperation[],
  playerId: string,
): PendingAssetOperation[] {
  return sortPendingOperations(operations.filter((operation) => operation.playerId === playerId))
}

export function findPendingForCatalog(
  operations: PendingAssetOperation[],
  kind: PendingAssetKind,
  assetId: string,
): PendingAssetOperation[] {
  return sortPendingOperations(operations.filter((operation) => operation.kind === kind && operation.assetId === assetId))
}

export function validateAbandonReason(reason: string): string {
  const trimmed = reason.trim()
  if (!trimmed) return '放棄待確認操作前必須填寫原因。'
  if (trimmed.length < 4) return '放棄原因太短，請說明已如何確認或為何接受風險。'
  return ''
}

export function parsePendingEnvelope(raw: string | null): { envelope: PendingOperationEnvelope; corrupt: boolean } {
  if (!raw) return { envelope: emptyEnvelope(), corrupt: false }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.operations) || !Array.isArray(parsed.abandoned)) {
      return { envelope: emptyEnvelope(), corrupt: true }
    }
    if (!parsed.operations.every(validOperation) || !parsed.abandoned.every(validAbandoned)) {
      return { envelope: emptyEnvelope(), corrupt: true }
    }
    return {
      envelope: {
        version: 1,
        operations: sortPendingOperations(parsed.operations),
        abandoned: parsed.abandoned.slice(-20),
      },
      corrupt: false,
    }
  } catch {
    return { envelope: emptyEnvelope(), corrupt: true }
  }
}

export function serializePendingEnvelope(envelope: PendingOperationEnvelope): string {
  return JSON.stringify({
    version: 1,
    operations: sortPendingOperations(envelope.operations),
    abandoned: envelope.abandoned.slice(-20),
  })
}

function browserStorage(): PendingStorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    const storage = window.localStorage
    const probe = `${PENDING_ASSET_OPERATIONS_KEY}.probe`
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return storage
  } catch {
    return null
  }
}

function dispatchPendingChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(PENDING_ASSET_OPERATIONS_EVENT))
}

export function loadPendingEnvelope(storage: PendingStorageLike | null = browserStorage()): PendingLoadResult {
  if (memoryOnly) {
    return { envelope: memoryEnvelope, corrupt: Boolean(corruptWarning), storageAvailable: false, warning: memoryWarning || corruptWarning }
  }
  if (!storage) {
    memoryOnly = true
    memoryWarning = '瀏覽器無法使用 localStorage，待確認操作只能保存在目前頁面；重新整理後將無法恢復。'
    return { envelope: memoryEnvelope, corrupt: false, storageAvailable: false, warning: memoryWarning }
  }
  try {
    const raw = storage.getItem(PENDING_ASSET_OPERATIONS_KEY)
    const parsed = parsePendingEnvelope(raw)
    if (parsed.corrupt && raw) {
      const quarantineKey = `${PENDING_ASSET_OPERATIONS_KEY}.corrupt.${Date.now()}`
      try {
        storage.setItem(quarantineKey, raw)
        storage.removeItem(PENDING_ASSET_OPERATIONS_KEY)
        corruptWarning = '待確認操作紀錄已損壞，原資料已隔離保存；請先查異動歷史與稽核紀錄，確認沒有未結案操作。'
        return {
          envelope: emptyEnvelope(),
          corrupt: true,
          storageAvailable: true,
          warning: corruptWarning,
        }
      } catch {
        memoryOnly = true
        memoryEnvelope = emptyEnvelope()
        memoryWarning = '待確認操作紀錄已損壞且無法隔離保存；目前只能使用頁面記憶體，請勿重新整理，並先查異動歷史。'
        return { envelope: memoryEnvelope, corrupt: true, storageAvailable: false, warning: memoryWarning }
      }
    }
    memoryEnvelope = parsed.envelope
    memoryOnly = false
    memoryWarning = ''
    return { envelope: parsed.envelope, corrupt: Boolean(corruptWarning), storageAvailable: true, warning: corruptWarning }
  } catch {
    memoryOnly = true
    memoryWarning = '瀏覽器無法讀取 localStorage，待確認操作只能保存在目前頁面；重新整理後將無法恢復。'
    return { envelope: memoryEnvelope, corrupt: false, storageAvailable: false, warning: memoryWarning }
  }
}

function writePendingEnvelope(
  envelope: PendingOperationEnvelope,
  storage: PendingStorageLike | null = browserStorage(),
): { persisted: boolean; warning: string } {
  memoryEnvelope = {
    version: 1,
    operations: sortPendingOperations(envelope.operations),
    abandoned: envelope.abandoned.slice(-20),
  }
  if (!storage) {
    memoryOnly = true
    memoryWarning = '瀏覽器無法使用 localStorage，待確認操作只能保存在目前頁面；重新整理後將無法恢復。'
    dispatchPendingChanged()
    return { persisted: false, warning: memoryWarning }
  }
  try {
    storage.setItem(PENDING_ASSET_OPERATIONS_KEY, serializePendingEnvelope(memoryEnvelope))
    memoryOnly = false
    memoryWarning = ''
    dispatchPendingChanged()
    return { persisted: true, warning: '' }
  } catch {
    memoryOnly = true
    memoryWarning = '待確認操作無法寫入 localStorage，只能保存在目前頁面；重新整理後將無法恢復。'
    dispatchPendingChanged()
    return { persisted: false, warning: memoryWarning }
  }
}

export function upsertPendingOperation(
  operation: PendingAssetOperation,
  storage: PendingStorageLike | null = browserStorage(),
): PendingSaveResult {
  const loaded = loadPendingEnvelope(storage)
  const conflict = loaded.envelope.operations.find((entry) => (
    entry.operationId !== operation.operationId && pendingLockKey(entry) === pendingLockKey(operation)
  ))
  if (conflict) {
    return {
      ok: false,
      persisted: loaded.storageAvailable,
      operations: loaded.envelope.operations,
      warning: loaded.warning,
      conflict,
    }
  }
  const operations = sortPendingOperations([
    ...loaded.envelope.operations.filter((entry) => entry.operationId !== operation.operationId),
    operation,
  ])
  const written = writePendingEnvelope({ ...loaded.envelope, operations }, storage)
  return { ok: true, persisted: written.persisted, operations, warning: written.warning || loaded.warning }
}

export function removePendingOperation(
  operationId: string,
  adminKey: string,
  storage: PendingStorageLike | null = browserStorage(),
): PendingSaveResult {
  const loaded = loadPendingEnvelope(storage)
  const operations = loaded.envelope.operations.filter((entry) => !(
    entry.operationId === operationId && entry.adminKey === adminKey
  ))
  const written = writePendingEnvelope({ ...loaded.envelope, operations }, storage)
  return { ok: true, persisted: written.persisted, operations, warning: written.warning || loaded.warning }
}

export function abandonPendingOperation(
  operationId: string,
  adminKey: string,
  abandonReason: string,
  storage: PendingStorageLike | null = browserStorage(),
  now = new Date(),
): PendingSaveResult & { error?: string } {
  const validation = validateAbandonReason(abandonReason)
  const loaded = loadPendingEnvelope(storage)
  if (validation) {
    return { ok: false, persisted: loaded.storageAvailable, operations: loaded.envelope.operations, warning: loaded.warning, error: validation }
  }
  const operation = loaded.envelope.operations.find((entry) => entry.operationId === operationId && entry.adminKey === adminKey)
  if (!operation) {
    return { ok: false, persisted: loaded.storageAvailable, operations: loaded.envelope.operations, warning: loaded.warning, error: '找不到這筆待確認操作，可能已在其他分頁結案。' }
  }
  const operations = loaded.envelope.operations.filter((entry) => entry.operationId !== operationId)
  const abandoned = [...loaded.envelope.abandoned, {
    ...operation,
    abandonReason: abandonReason.trim(),
    abandonedAt: now.toISOString(),
  }].slice(-20)
  const written = writePendingEnvelope({ version: 1, operations, abandoned }, storage)
  return { ok: true, persisted: written.persisted, operations, warning: written.warning || loaded.warning }
}

export function usePendingAssetOperations(adminKey: string) {
  const [initialLoad] = useState(() => loadPendingEnvelope())
  const [allOperations, setAllOperations] = useState<PendingAssetOperation[]>(initialLoad.envelope.operations)
  const [warning, setWarning] = useState(initialLoad.warning)

  const reload = useCallback(() => {
    const loaded = loadPendingEnvelope()
    setAllOperations(loaded.envelope.operations)
    setWarning(loaded.warning)
    return loaded
  }, [])

  useEffect(() => {
    reload()
    const onStorage = (event: StorageEvent) => {
      if (event.key === PENDING_ASSET_OPERATIONS_KEY || event.key === null) reload()
    }
    const onChanged = () => reload()
    window.addEventListener('storage', onStorage)
    window.addEventListener(PENDING_ASSET_OPERATIONS_EVENT, onChanged)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(PENDING_ASSET_OPERATIONS_EVENT, onChanged)
    }
  }, [adminKey, reload])

  const operations = useMemo(
    () => sortPendingOperations(allOperations.filter((operation) => operation.adminKey === adminKey)),
    [adminKey, allOperations],
  )

  const save = useCallback((operation: PendingAssetOperation) => {
    const result = upsertPendingOperation(operation)
    setAllOperations(loadPendingEnvelope().envelope.operations)
    setWarning(result.warning)
    return result
  }, [])

  const remove = useCallback((operationId: string) => {
    const result = removePendingOperation(operationId, adminKey)
    setAllOperations(loadPendingEnvelope().envelope.operations)
    setWarning(result.warning)
    return result
  }, [adminKey])

  const abandon = useCallback((operationId: string, reason: string) => {
    const result = abandonPendingOperation(operationId, adminKey, reason)
    setAllOperations(loadPendingEnvelope().envelope.operations)
    setWarning(result.warning)
    return result
  }, [adminKey])

  return {
    operations,
    allOperations,
    warning: warning || (memoryOnly ? memoryWarning : ''),
    reload,
    save,
    remove,
    abandon,
  }
}
