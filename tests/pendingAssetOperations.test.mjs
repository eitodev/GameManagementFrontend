import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PENDING_ASSET_OPERATIONS_KEY,
  abandonPendingOperation,
  adminPartitionKey,
  classifyAssetMutationError,
  findPendingForAsset,
  findPendingForCatalog,
  findPendingForPlayer,
  isPendingOperationExpired,
  loadPendingEnvelope,
  parsePendingEnvelope,
  pendingOperationExpiry,
  removePendingOperation,
  serializePendingEnvelope,
  upsertPendingOperation,
  validateAbandonReason,
} from '../src/pendingAssetOperations.ts'

function fakeStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
    removeItem(key) { values.delete(key) },
  }
}

function operation(overrides = {}) {
  const createdAt = overrides.createdAt ?? '2026-12-29T00:00:00.000Z'
  return {
    schemaVersion: 1,
    operationId: 'op-1',
    adminKey: 'admin-1',
    adminId: 'admin-1',
    adminUsername: 'showcase',
    playerId: 'player-1',
    playerName: 'Tester',
    playerCode: 'P001',
    kind: 'inventory',
    assetId: 'item-1',
    assetName: 'Healing Potion',
    assetCode: 'demo-healing-potion',
    action: 'grant',
    amount: 2,
    delta: 2,
    beforeQuantity: 1,
    targetQuantity: 3,
    reason: '測試補償',
    endpoint: '/players/player-1/inventory/items/item-1/grant',
    body: { operation_id: 'op-1', quantity: 2, reason: '測試補償' },
    createdAt,
    updatedAt: createdAt,
    expiresAt: pendingOperationExpiry(createdAt),
    status: 'unknown',
    attempts: 1,
    lastErrorStatus: 0,
    lastErrorMessage: '結果不明',
    ...overrides,
  }
}

test('admin partition prefers id and falls back to username', () => {
  assert.equal(adminPartitionKey({ id: 'a1', username: 'showcase' }), 'a1')
  assert.equal(adminPartitionKey({ username: 'showcase' }), 'showcase')
  assert.equal(adminPartitionKey(null), '')
})

test('pending operations persist, partition by admin, and sort oldest first', () => {
  const storage = fakeStorage()
  const later = operation({ operationId: 'op-2', assetId: 'item-2', body: { operation_id: 'op-2', quantity: 1, reason: 'x' }, createdAt: '2026-12-29T02:00:00.000Z' })
  const earlier = operation({ createdAt: '2026-12-29T01:00:00.000Z' })
  const otherAdmin = operation({ operationId: 'op-3', adminKey: 'admin-2', assetId: 'item-3', body: { operation_id: 'op-3', quantity: 1, reason: 'x' }, createdAt: '2026-12-29T01:30:00.000Z' })

  assert.equal(upsertPendingOperation(later, storage).ok, true)
  assert.equal(upsertPendingOperation(earlier, storage).ok, true)
  assert.equal(upsertPendingOperation(otherAdmin, storage).ok, true)

  const loaded = loadPendingEnvelope(storage)
  assert.equal(loaded.corrupt, false)
  assert.deepEqual(loaded.envelope.operations.map((entry) => entry.operationId), ['op-1', 'op-3', 'op-2'])
  assert.deepEqual(
    loaded.envelope.operations.filter((entry) => entry.adminKey === 'admin-1').map((entry) => entry.operationId),
    ['op-1', 'op-2'],
  )
})

test('same player and asset cannot create a second pending operation', () => {
  const storage = fakeStorage()
  assert.equal(upsertPendingOperation(operation(), storage).ok, true)
  const conflict = upsertPendingOperation(operation({
    operationId: 'op-2',
    body: { operation_id: 'op-2', quantity: 1, reason: 'again' },
  }), storage)
  assert.equal(conflict.ok, false)
  assert.equal(conflict.conflict.operationId, 'op-1')
  assert.equal(loadPendingEnvelope(storage).envelope.operations.length, 1)
})

test('lock matching is scoped to player, kind, and asset', () => {
  const operations = [
    operation(),
    operation({ operationId: 'op-2', playerId: 'player-2', body: { operation_id: 'op-2', quantity: 1, reason: 'x' } }),
    operation({ operationId: 'op-3', kind: 'currency', assetId: 'currency-1', body: { operation_id: 'op-3', amount: 1, reason: 'x' } }),
  ]
  assert.equal(findPendingForAsset(operations, 'player-1', 'inventory', 'item-1').operationId, 'op-1')
  assert.equal(findPendingForAsset(operations, 'player-1', 'inventory', 'item-2'), undefined)
  assert.deepEqual(findPendingForPlayer(operations, 'player-1').map((entry) => entry.operationId), ['op-1', 'op-3'])
  assert.deepEqual(findPendingForCatalog(operations, 'inventory', 'item-1').map((entry) => entry.operationId), ['op-1', 'op-2'])
})

test('expiry marks review time without removing or unlocking the operation', () => {
  const entry = operation()
  assert.equal(isPendingOperationExpired(entry, Date.parse('2027-01-04T23:59:59.000Z')), false)
  assert.equal(isPendingOperationExpired(entry, Date.parse('2027-01-05T00:00:00.000Z')), true)
  const storage = fakeStorage()
  upsertPendingOperation(entry, storage)
  assert.equal(loadPendingEnvelope(storage).envelope.operations.length, 1)
})

test('error classification retains unknown, conflict, and auth but rejects deterministic 4xx', () => {
  assert.equal(classifyAssetMutationError(0), 'unknown')
  assert.equal(classifyAssetMutationError(503), 'unknown')
  assert.equal(classifyAssetMutationError(null), 'unknown')
  assert.equal(classifyAssetMutationError(409), 'conflict')
  assert.equal(classifyAssetMutationError(401), 'auth')
  assert.equal(classifyAssetMutationError(400), 'rejected')
  assert.equal(classifyAssetMutationError(403), 'rejected')
  assert.equal(classifyAssetMutationError(404), 'rejected')
  assert.equal(classifyAssetMutationError(422), 'rejected')
})

test('corrupt storage is quarantined instead of silently overwritten', () => {
  const storage = fakeStorage({ [PENDING_ASSET_OPERATIONS_KEY]: '{broken' })
  const loaded = loadPendingEnvelope(storage)
  assert.equal(loaded.corrupt, true)
  assert.match(loaded.warning, /損壞/)
  assert.equal(storage.getItem(PENDING_ASSET_OPERATIONS_KEY), null)
  assert.equal([...storage.values.keys()].some((key) => key.includes('.corrupt.')), true)
})

test('serialization rejects operations whose body operation id differs', () => {
  const bad = operation({ body: { operation_id: 'different', quantity: 2, reason: '測試補償' } })
  const raw = serializePendingEnvelope({ version: 1, operations: [bad], abandoned: [] })
  assert.equal(parsePendingEnvelope(raw).corrupt, true)
})

test('abandon requires a meaningful reason and records local abandonment', () => {
  assert.match(validateAbandonReason(''), /必須/)
  assert.match(validateAbandonReason('好'), /太短/)
  assert.equal(validateAbandonReason('已查歷史與稽核，確認不存在'), '')

  const storage = fakeStorage()
  upsertPendingOperation(operation(), storage)
  const rejected = abandonPendingOperation('op-1', 'admin-1', '', storage)
  assert.equal(rejected.ok, false)
  assert.equal(loadPendingEnvelope(storage).envelope.operations.length, 1)

  const abandoned = abandonPendingOperation('op-1', 'admin-1', '已查歷史與稽核，確認不存在', storage, new Date('2026-12-30T00:00:00.000Z'))
  assert.equal(abandoned.ok, true)
  const loaded = loadPendingEnvelope(storage)
  assert.equal(loaded.envelope.operations.length, 0)
  assert.equal(loaded.envelope.abandoned[0].abandonReason, '已查歷史與稽核，確認不存在')
})

test('remove only removes the matching admin partition', () => {
  const storage = fakeStorage()
  upsertPendingOperation(operation(), storage)
  removePendingOperation('op-1', 'admin-2', storage)
  assert.equal(loadPendingEnvelope(storage).envelope.operations.length, 1)
  removePendingOperation('op-1', 'admin-1', storage)
  assert.equal(loadPendingEnvelope(storage).envelope.operations.length, 0)
})

test('storage write failure keeps pending operation in page memory with warning', () => {
  const storage = fakeStorage()
  storage.setItem = () => { throw new Error('quota') }
  const saved = upsertPendingOperation(operation({ operationId: 'op-memory', body: { operation_id: 'op-memory', quantity: 2, reason: '測試補償' } }), storage)
  assert.equal(saved.ok, true)
  assert.equal(saved.persisted, false)
  assert.match(saved.warning, /目前頁面/)
  assert.deepEqual(loadPendingEnvelope(storage).envelope.operations.map((entry) => entry.operationId), ['op-memory'])
})
