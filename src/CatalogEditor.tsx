import { useEffect, useRef, useState } from 'react'
import { apiRequest, errorMessage } from './api'
import type { CurrencyDefinition, ItemDefinition } from './api'
import { useAuth } from './auth'
import { LockedActionButton, permissionReason } from './LockedAction'
import { useModalScrollLock } from './modalScrollLock'
import { adminPartitionKey, findPendingForCatalog, usePendingAssetOperations } from './pendingAssetOperations'

export type CatalogKind = 'inventory' | 'currency'
export type CatalogRow = {
  id: string; code: string; name: string; description: string | null; isActive: boolean
  maxStack: number | null; isStackable: boolean | null; isDemoSeed: boolean; createdAt: string; updatedAt: string
}

export function CatalogEditor({ kind, row, onClose, onSaved }: {
  kind: CatalogKind; row: CatalogRow | null; onClose: () => void; onSaved: (id: string, deleted: boolean) => void
}) {
  const { admin, hasPermission } = useAuth()
  const pendingStore = usePendingAssetOperations(adminPartitionKey(admin))
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const [code, setCode] = useState(row?.code ?? '')
  const [name, setName] = useState(row?.name ?? '')
  const [description, setDescription] = useState(row?.description ?? '')
  const [active, setActive] = useState(row?.isActive ?? true)
  const [stackable, setStackable] = useState(row?.isStackable ?? true)
  const [maxStack, setMaxStack] = useState(String(row?.maxStack ?? 9999))
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  const base = kind === 'inventory' ? '/items' : '/currencies'
  const stack = stackable ? Number(maxStack) : 1
  const valid = Boolean(name.trim() && (row || code.trim()) &&
    (kind !== 'inventory' || (Number.isSafeInteger(stack) && stack >= 1 && stack <= 2147483647)))
  const catalogPending = row ? findPendingForCatalog(pendingStore.operations, kind, row.id) : []
  const pendingReason = catalogPending.length
    ? `此目錄定義有 ${catalogPending.length} 筆待確認資產操作，請先完成結案再修改、停用或刪除。`
    : ''
  async function save() {
    if (!valid || busy) return
    if (pendingReason) { setError(pendingReason); return }
    setBusy(true); setError('')
    const fields = { name: name.trim(), description: description.trim() || null }
    const stackFields = kind === 'inventory' ? { is_stackable: stackable, max_stack: stack } : {}
    try {
      const result = await apiRequest<ItemDefinition | CurrencyDefinition>(row ? base + '/' + row.id : base, {
        method: row ? 'PUT' : 'POST',
        body: row ? { ...fields, ...stackFields, is_active: active } : { code: code.trim(), ...fields, ...stackFields },
      })
      onSaved(result.id, false)
    } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
  }
  async function remove() {
    if (!row || busy) return
    if (pendingReason) { setError(pendingReason); setDeleting(false); return }
    setBusy(true); setError('')
    try {
      await apiRequest<void>(base + '/' + row.id, { method: 'DELETE' })
      onSaved(row.id, true)
    } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
  }
  return <dialog ref={dialog} className="asset-dialog catalog-editor" aria-labelledby="catalog-editor-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <h2 id="catalog-editor-title">{deleting ? '確認刪除' : (row ? '修改' : '新增') + (kind === 'inventory' ? '道具' : '貨幣')}</h2>
    {pendingReason && <p role="alert">{pendingReason}</p>}
    {deleting ? <><p>確定刪除 {row?.name}？若已有相關交易，後端可能拒絕刪除。</p>
      <div className="asset-dialog-actions"><button className="asset-button" disabled={busy} onClick={() => setDeleting(false)}>返回</button>
        <button className="asset-primary" disabled={busy} onClick={() => void remove()}>確認刪除</button></div></> :
      <form onSubmit={(event) => { event.preventDefault(); void save() }}>
        <label>代碼<input required maxLength={100} value={code} readOnly={Boolean(row)} onChange={(event) => setCode(event.target.value)} /></label>
        <label>名稱<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>說明<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        {kind === 'inventory' && <>
          <label className="catalog-check"><input type="checkbox" checked={stackable} onChange={(event) => { setStackable(event.target.checked); if (!event.target.checked) setMaxStack('1') }} /> 可堆疊</label>
          <label>堆疊上限<input type="number" min="1" max="2147483647" step="1" required disabled={!stackable} value={stackable ? maxStack : '1'} onChange={(event) => setMaxStack(event.target.value)} /></label>
        </>}
        {row && <label className="catalog-check"><input type="checkbox" checked={active} disabled={Boolean(pendingReason)} onChange={(event) => setActive(event.target.checked)} /> 啟用</label>}
        <div className="asset-dialog-actions">{row && (pendingReason
          ? <LockedActionButton className="asset-button" reason={pendingReason}>刪除</LockedActionButton>
          : hasPermission(kind === 'inventory' ? 'item:delete' : 'currency:delete')
            ? <button className="asset-button" type="button" disabled={busy} onClick={() => setDeleting(true)}>刪除</button>
            : <LockedActionButton className="asset-button" reason={permissionReason(kind === 'inventory' ? 'item:delete' : 'currency:delete', `刪除${kind === 'inventory' ? '道具' : '貨幣'}定義`)}>刪除</LockedActionButton>)}
          <button className="asset-button" type="button" disabled={busy} onClick={onClose}>取消</button>
          <button className="asset-primary" type="submit" disabled={!valid || busy || Boolean(pendingReason)}>{busy ? '儲存中…' : '儲存'}</button></div>
      </form>}
    {error && <p role="alert">{error}</p>}
  </dialog>
}
