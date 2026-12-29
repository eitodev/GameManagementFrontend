import { CatalogEditor } from './CatalogEditor'
import type { CatalogKind, CatalogRow } from './CatalogEditor'
import { matchesCatalogSearch } from './catalogSearch'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, ClipboardList, Search } from 'lucide-react'
import { apiRequest, errorMessage, withQuery } from './api'
import type { AuditLog, CurrencyDefinition, ItemDefinition, PageResponse } from './api'
import { DateFilterInput } from './DateFilterInput'
import { useAuth } from './auth'
import './catalog-audit.css'
import './governance.css'
import { LockedActionButton, permissionReason } from './LockedAction'
import { useModalScrollLock } from './modalScrollLock'
import { auditTargetTitle, formatAuditTarget } from './auditTarget'
import { adminPartitionKey, findPendingForCatalog, usePendingAssetOperations } from './pendingAssetOperations'

export function CatalogPage() {
  const { admin, hasPermission } = useAuth()
  const pendingStore = usePendingAssetOperations(adminPartitionKey(admin))
  const [kind, setKind] = useState<CatalogKind>('inventory')
  const [query, setQuery] = useState('')
  const [rows, setRows] = useState<CatalogRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<CatalogRow | null>(null)
  const [editor, setEditor] = useState<{ row: CatalogRow | null } | null>(null)
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    const request = kind === 'inventory'
      ? apiRequest<ItemDefinition[]>('/items', { signal: controller.signal }).then((items) => items.map((item): CatalogRow => ({
          id: item.id,
          code: item.code,
          name: item.name,
          description: item.description,
          isActive: item.is_active,
          maxStack: item.max_stack,
          isStackable: item.is_stackable,
          isDemoSeed: Boolean(item.is_demo_seed),
          createdAt: item.created_at,
          updatedAt: item.updated_at,
        })))
      : apiRequest<CurrencyDefinition[]>('/currencies', { signal: controller.signal }).then((currencies) => currencies.map((currency): CatalogRow => ({
          id: currency.id,
          code: currency.code,
          name: currency.name,
          description: currency.description,
          isActive: currency.is_active,
          maxStack: null,
          isStackable: null,
          isDemoSeed: Boolean(currency.is_demo_seed),
          createdAt: currency.created_at,
          updatedAt: currency.updated_at,
        })))
    request
      .then(setRows)
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setRows([])
        setError(errorMessage(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [kind, revision])

  const filtered = rows.filter((row) => matchesCatalogSearch(row, query))

  return <div className="ca-page">
    <div className="ca-heading"><div><div className="eyebrow">遊戲資料 / 目錄</div><h1>遊戲目錄</h1><p>建立、修改、停用與刪除自己建立的道具／貨幣定義；系統預置目錄受後端保護。</p></div><span className="asset-tag">API 即時資料</span></div>
    <section className="ca-panel">
      <div className="asset-toolbar">{hasPermission(kind === 'inventory' ? 'item:create' : 'currency:create')
        ? <button type="button" className="asset-primary" onClick={() => setEditor({ row: null })}>新增{kind === 'inventory' ? '道具' : '貨幣'}</button>
        : <LockedActionButton className="asset-primary" reason={permissionReason(kind === 'inventory' ? 'item:create' : 'currency:create', `新增${kind === 'inventory' ? '道具' : '貨幣'}定義`)}>新增{kind === 'inventory' ? '道具' : '貨幣'}</LockedActionButton>}</div>
      {notice && <p role="status" className="asset-note">{notice}</p>}
      <p className="asset-note">標示「系統預置」的目錄不可修改、停用或刪除；訪客建立的目錄可完整 CRUD，Demo reset 時會清除。</p>
      <div className="ca-tabs" aria-label="目錄分類">
        <button type="button" aria-pressed={kind === 'inventory'} onClick={() => { setKind('inventory'); setQuery(''); setDetail(null) }}>道具目錄</button>
        <button type="button" aria-pressed={kind === 'currency'} onClick={() => { setKind('currency'); setQuery(''); setDetail(null) }}>貨幣目錄</button>
      </div>
      <label className="ca-search"><Search size={17} /><span className="ca-sr">搜尋目錄</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋名稱或代碼" /></label>
      {error ? <div className="ca-empty" role="alert"><strong>無法載入目錄</strong><span>{error}</span></div>
        : loading ? <div className="ca-empty"><strong>載入目錄中…</strong></div>
        : filtered.length ? <div className="ca-table-wrap"><table className="ca-table"><thead><tr><th>名稱</th><th>代碼</th><th>狀態</th>{kind === 'inventory' && <th>堆疊上限</th>}<th>詳情</th></tr></thead>
          <tbody>{filtered.map((row) => <tr key={row.id}><td><strong>{row.name}</strong>{row.isDemoSeed && <span className="seed-badge">系統預置</span>}</td><td>{row.code}</td><td>{row.isActive ? '啟用' : '停用'}</td>
            {kind === 'inventory' && <td>{row.maxStack === 1 ? '不可堆疊' : row.maxStack?.toLocaleString('zh-TW')}</td>}
            <td><button type="button" className="asset-button" onClick={() => setDetail(row)}>查看</button>
              {(() => {
                const catalogPending = findPendingForCatalog(pendingStore.operations, kind, row.id)
                if (catalogPending.length) {
                  return <LockedActionButton className="asset-button" reason={`此目錄定義有 ${catalogPending.length} 筆待確認資產操作，請先完成結案再修改、停用或刪除。`}>修改</LockedActionButton>
                }
                return !hasPermission(kind === 'inventory' ? 'item:update' : 'currency:update')
                  ? <LockedActionButton className="asset-button" reason={permissionReason(kind === 'inventory' ? 'item:update' : 'currency:update', `修改${kind === 'inventory' ? '道具' : '貨幣'}定義`)}>修改</LockedActionButton>
                  : row.isDemoSeed
                    ? <LockedActionButton className="asset-button" reason="系統預置目錄不可修改、停用或刪除。請先新增自己的目錄定義再測試。">修改</LockedActionButton>
                    : <button type="button" className="asset-button" onClick={() => setEditor({ row })}>修改</button>
              })()}</td></tr>)}</tbody></table></div>
        : <div className="ca-empty"><strong>沒有符合條件的目錄項目。</strong></div>}
      <p className="asset-note">共 {filtered.length} 筆</p>
    </section>
    {editor && <CatalogEditor key={editor.row?.id ?? kind + ':new'} kind={kind} row={editor.row}
      onClose={() => setEditor(null)} onSaved={(_id, deleted) => {
        setEditor(null)
        setNotice(deleted ? '目錄項目已刪除。' : '目錄項目已儲存。')
        setRevision((value) => value + 1)
      }} />}
    {detail && <DetailDialog title={detail.name} onClose={() => setDetail(null)}>
      <dl className="ca-dl">
        <div><dt>識別碼</dt><dd>{detail.id}</dd></div>
        <div><dt>代碼</dt><dd>{detail.code}</dd></div>
        <div><dt>類別</dt><dd>{kind === 'inventory' ? '道具' : '貨幣'}</dd></div>
        <div><dt>狀態</dt><dd>{detail.isActive ? '啟用' : '停用'}{detail.isDemoSeed ? ' · 系統預置' : ''}</dd></div>
        <div><dt>說明</dt><dd>{detail.description ?? '—'}</dd></div>
        {kind === 'inventory' && <div><dt>堆疊上限</dt><dd>{detail.maxStack}</dd></div>}
        <div><dt>建立時間</dt><dd>{displayDate(detail.createdAt)}</dd></div>
        <div><dt>更新時間</dt><dd>{displayDate(detail.updatedAt)}</dd></div>
      </dl>
    </DetailDialog>}
  </div>
}

function displayDate(value: string) {
  return new Date(value).toLocaleString('zh-TW', { timeZone: 'UTC' }) + ' UTC'
}

export function AuditPage() {
  const [action, setAction] = useState('')
  const [resource, setResource] = useState('')
  const [status, setStatus] = useState('')
  const [resourceId, setResourceId] = useState('')
  const [from, setFrom] = useState('')
  const [until, setUntil] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<PageResponse<AuditLog> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<AuditLog | null>(null)
  const [copyNotice, setCopyNotice] = useState('')
  const dateError = Boolean(from && until && from > until)

  async function copyResourceId(resourceId: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(resourceId)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = resourceId
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        const copied = document.execCommand('copy')
        textarea.remove()
        if (!copied) throw new Error('copy failed')
      }
      setCopyNotice('已複製完整識別碼')
    } catch {
      setCopyNotice('複製失敗，請手動選取識別碼')
    }
  }

  useEffect(() => {
    if (dateError) {
      setResult(null)
      setLoading(false)
      setError('')
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError('')
      apiRequest<PageResponse<AuditLog>>(withQuery('/audit-logs', {
        page,
        page_size: 20,
        action: action.trim() || undefined,
        resource_type: resource.trim() || undefined,
        resource_id: resourceId.trim() || undefined,
        status: status || undefined,
        created_after: from ? `${from}T00:00:00Z` : undefined,
        created_before: until ? `${until}T23:59:59Z` : undefined,
      }), { signal: controller.signal })
        .then(setResult)
        .catch((requestError: unknown) => {
          if (requestError instanceof DOMException && requestError.name === 'AbortError') return
          setResult(null)
          setError(errorMessage(requestError))
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [action, resource, resourceId, status, from, until, page, dateError])

  const pages = Math.max(1, result?.pages ?? 1)

  return <div className="ca-page">
    <div className="ca-heading"><div><div className="eyebrow">遊戲資料 / 業務紀錄</div><h1>稽核紀錄</h1><p>追蹤玩家狀態與資產異動。</p></div><span className="asset-tag">API 即時資料</span></div>
    <section className="ca-panel">
      <h2>查詢條件</h2>
      <div className="ca-filters">
        <label>操作類型<input value={action} onChange={(event) => { setAction(event.target.value); setPage(1) }} placeholder="例如 player.ban" /></label>
        <label>對象類型<input value={resource} onChange={(event) => { setResource(event.target.value); setPage(1) }} placeholder="例如 player（玩家）" /></label>
        <label>對象識別碼<input value={resourceId} onChange={(event) => { setResourceId(event.target.value); setPage(1) }} placeholder="UUID" /></label>
        <label>結果<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}><option value="">全部</option><option value="success">成功</option><option value="failure">失敗</option></select></label>
        <label>起日（UTC）<DateFilterInput value={from} max={until} onCommit={(value) => { setFrom(value); setPage(1) }} /></label>
        <label>迄日（UTC）<DateFilterInput value={until} min={from} onCommit={(value) => { setUntil(value); setPage(1) }} /></label>
      </div>
      {dateError && <p role="alert">起日不可晚於迄日。</p>}
      <button type="button" className="asset-button" onClick={() => { setAction(''); setResource(''); setResourceId(''); setStatus(''); setFrom(''); setUntil(''); setPage(1) }}>清除條件</button>
    </section>
    <section className="ca-panel">
      <div className="ca-heading"><h2>稽核紀錄列表</h2><span className="asset-note">{loading ? '載入中…' : `共 ${result?.total ?? 0} 筆`}</span></div>
      {error ? <div className="ca-empty" role="alert"><strong>無法載入稽核紀錄</strong><span>{error}</span></div>
        : loading && !result ? <div className="ca-empty"><strong>載入稽核紀錄中…</strong></div>
        : result?.items.length ? <div className="ca-table-wrap"><table className="ca-table"><thead><tr><th>時間</th><th>操作</th><th>操作對象</th><th>結果</th><th>詳情</th></tr></thead>
          <tbody>{result.items.map((row) => <tr key={row.id}>
            <td>{displayDate(row.created_at)}</td><td>{row.action}</td><td><span className="ca-target" title={auditTargetTitle(row)}>{formatAuditTarget(row)}</span></td><td>{row.status === 'success' ? '成功' : '失敗'}</td>
            <td><button type="button" className="asset-button" onClick={() => { setSelected(row); setCopyNotice('') }}>查看</button></td></tr>)}</tbody></table></div>
        : <div className="ca-empty"><ClipboardList size={25} /><strong>目前沒有符合條件的紀錄</strong><span>請調整查詢條件。</span></div>}
      <div className="player-pagination"><span>第 {page} / {pages} 頁</span><div>
        <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} aria-label="上一頁">‹</button>
        <button type="button" disabled={page >= pages || loading} onClick={() => setPage(page + 1)} aria-label="下一頁">›</button></div></div>
    </section>
    {selected && <DetailDialog title="稽核紀錄詳情" onClose={() => setSelected(null)}>
      <dl className="ca-dl">
        <div><dt>操作</dt><dd>{selected.action}</dd></div>
        <div><dt>時間</dt><dd>{displayDate(selected.created_at)}</dd></div>
        <div><dt>操作者</dt><dd>{selected.actor_id ?? selected.actor_type}</dd></div>
        <div><dt>操作對象</dt><dd><span className="ca-target-full" title={auditTargetTitle(selected)}>{formatAuditTarget(selected, { full: true })}</span>
          {selected.resource_id && <span className="ca-copy-row"><button type="button" className="asset-button" onClick={() => void copyResourceId(selected.resource_id!)}>複製識別碼</button>
            {copyNotice && <span role="status">{copyNotice}</span>}</span>}</dd></div>
        <div><dt>結果</dt><dd>{selected.status === 'success' ? '成功' : '失敗'}</dd></div>
        <div><dt>Request ID</dt><dd>{selected.request_id}</dd></div>
        {selected.error_message && <div><dt>錯誤</dt><dd>{selected.error_message}</dd></div>}
      </dl>
      <div className="ca-diff">
        <div><strong>異動前</strong><pre>{JSON.stringify(selected.old_values, null, 2)}</pre></div>
        <div><strong>異動後</strong><pre>{JSON.stringify(selected.new_values, null, 2)}</pre></div>
      </div>
    </DetailDialog>}
  </div>
}

function DetailDialog({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} className="asset-dialog ca-dialog" onCancel={(event) => { event.preventDefault(); onClose() }} aria-label={title}>
    <div className="ca-dialog-title"><BookOpen size={18} /><h2>{title}</h2></div>{children}
    <button type="button" className="asset-button" onClick={onClose}>關閉</button>
  </dialog>
}




