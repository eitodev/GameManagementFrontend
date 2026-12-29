import { PlayerCreateDialog } from './PlayerCreateDialog'
import { PlayerAssets } from './AssetsPreview'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Filter, Search, Users } from 'lucide-react'
import { apiRequest, errorMessage, withQuery } from './api'
import type { PageResponse, Player, PlayerStatus } from './api'
import { useAuth } from './auth'
import { DateFilterInput } from './DateFilterInput'
import './players.css'
import './governance.css'
import { LockedActionButton, permissionReason } from './LockedAction'
import { useModalScrollLock } from './modalScrollLock'
import { adminPartitionKey, findPendingForPlayer, usePendingAssetOperations } from './pendingAssetOperations'

const statusLabels: Record<PlayerStatus, string> = {
  active: '正常',
  suspended: '暫停',
  banned: '停權',
}

const dateFormatter = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
})

function formatDate(value: string | null) {
  return value ? dateFormatter.format(new Date(value)) : '尚無紀錄'
}

function StatusBadge({ status }: { status: PlayerStatus }) {
  return <span className={'player-status player-status-' + status}><span />{statusLabels[status]}</span>
}

export function PlayerListPage() {
  const { hasPermission } = useAuth()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const keyword = params.get('q') ?? ''
  const status = params.get('status') ?? ''
  const level = params.get('level') ?? ''
  const from = params.get('from') ?? ''
  const until = params.get('until') ?? ''
  const sort = params.get('sort') ?? 'created_at:desc'
  const pageSize = [10, 20, 50].includes(Number(params.get('size'))) ? Number(params.get('size')) : 10
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)
  const dateError = Boolean(from && until && from > until)
  const [result, setResult] = useState<PageResponse<Player> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function update(values: Record<string, string>, resetPage = true) {
    const next = new URLSearchParams(params)
    if (resetPage) next.delete('page')
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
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
      const [sortBy, sortOrder] = sort.split(':')
      setLoading(true)
      setError('')
      apiRequest<PageResponse<Player>>(withQuery('/players', {
        page,
        page_size: pageSize,
        keyword: keyword.trim() || undefined,
        status: status || undefined,
        level: level ? Number(level) : undefined,
        registered_after: from ? `${from}T00:00:00Z` : undefined,
        registered_before: until ? `${until}T23:59:59Z` : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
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
  }, [keyword, status, level, from, until, sort, page, pageSize, dateError])

  const pages = Math.max(1, result?.pages ?? 1)
  const returnTo = location.pathname + location.search

  return (
    <div className="players-page">
            <div className="player-page-heading"><div className="eyebrow">營運管理 / 玩家</div><h1>玩家管理</h1><p>搜尋玩家、查看帳號狀態與營運資料。</p></div>
      <div className="asset-toolbar">{hasPermission('player:create')
        ? <button type="button" className="asset-primary" onClick={() => setCreating(true)}>新增玩家</button>
        : <LockedActionButton className="asset-primary" reason={permissionReason('player:create', '新增玩家')}>新增玩家</LockedActionButton>}</div>
      {creating && <PlayerCreateDialog onClose={() => setCreating(false)} onCreated={(player) => {
        setCreating(false)
        navigate('/players/' + player.id, { state: { from: returnTo } })
      }} />}
      <section className="player-panel" aria-label="玩家查詢條件">
        <div className="player-panel-title"><Filter size={17} /><h2>查詢條件</h2></div>
        <div className="player-filters">
          <label className="player-search">關鍵字
            <span className="player-input-icon"><Search size={17} /><input value={keyword} onChange={(event) => update({ q: event.target.value })} placeholder="玩家代碼、暱稱、電子郵件或識別碼" /></span>
          </label>
          <label>帳號狀態<select value={status} onChange={(event) => update({ status: event.target.value })}>
            <option value="">全部狀態</option>
            {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></label>
          <label>玩家等級<input type="number" min="1" step="1" value={level} onChange={(event) => update({ level: event.target.value })} placeholder="不限" /></label>
          <label>註冊起日（UTC）<DateFilterInput value={from} max={until} onCommit={(value) => update({ from: value })} /></label>
          <label>註冊迄日（UTC）<DateFilterInput value={until} min={from} onCommit={(value) => update({ until: value })} /></label>
          <label>排序<select value={sort} onChange={(event) => update({ sort: event.target.value })}>
            <option value="created_at:desc">建立時間・新到舊</option><option value="created_at:asc">建立時間・舊到新</option>
            <option value="updated_at:desc">更新時間・新到舊</option><option value="updated_at:asc">更新時間・舊到新</option>
            <option value="level:desc">等級・高到低</option><option value="level:asc">等級・低到高</option>
          </select></label>
        </div>
        <div className="player-filter-footer">
          {dateError && <span role="alert">註冊起日不可晚於迄日。</span>}
          <button type="button" className="player-button-muted" onClick={() => setParams({}, { replace: true })}>清除條件</button>
        </div>
      </section>

      <section className="player-panel player-results" aria-label="玩家列表">
        <div className="player-results-header"><div className="player-panel-title"><Users size={18} /><h2>玩家列表</h2></div><span>{loading ? '載入中…' : `共 ${result?.total ?? 0} 筆`}</span></div>
        {error ? <div className="player-empty" role="alert"><strong>無法載入玩家資料</strong><span>{error}</span></div>
          : loading && !result ? <div className="player-empty"><strong>載入玩家資料中…</strong></div>
          : result?.items.length ? <div className="player-table-wrap"><table className="player-table">
            <thead><tr><th>玩家</th><th>電子郵件</th><th>等級</th><th>狀態</th><th>註冊時間（UTC）</th><th>詳情</th></tr></thead>
            <tbody>{result.items.map((player) => <tr key={player.id}>
              <td><Link className="player-name-link" to={'/players/' + player.id} state={{ from: returnTo }}>{player.nickname}</Link>{player.is_demo_seed && <span className="seed-badge">系統預置</span>}<small>{player.player_code}</small></td>
              <td>{player.email ?? '—'}</td><td>{player.level}</td><td><StatusBadge status={player.status} /></td>
              <td>{formatDate(player.registered_at)}</td>
              <td><Link className="player-detail-link" to={'/players/' + player.id} state={{ from: returnTo }}>查看</Link></td>
            </tr>)}</tbody>
          </table></div> : <div className="player-empty"><Search size={23} /><strong>沒有符合條件的玩家</strong><span>請調整搜尋或篩選條件。</span></div>}
        <div className="player-pagination">
          <label>每頁筆數 <select value={pageSize} onChange={(event) => update({ size: event.target.value })}><option>10</option><option>20</option><option>50</option></select></label>
          <div><button type="button" disabled={page <= 1 || loading} onClick={() => update({ page: String(page - 1) }, false)} aria-label="上一頁"><ChevronLeft size={17} /></button>
            <span>第 {page} / {pages} 頁</span>
            <button type="button" disabled={page >= pages || loading} onClick={() => update({ page: String(page + 1) }, false)} aria-label="下一頁"><ChevronRight size={17} /></button></div>
        </div>
      </section>
    </div>
  )
}

export function PlayerDetailPage() {
  const navigate = useNavigate()
  const { playerId } = useParams()
  const location = useLocation()
  const { admin, hasPermission } = useAuth()
  const pendingStore = usePendingAssetOperations(adminPartitionKey(admin))
  const [player, setPlayer] = useState<Player | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [operation, setOperation] = useState<'active' | 'banned' | null>(null)
  const [editingEmail, setEditingEmail] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [message, setMessage] = useState('')
  const state = location.state as { from?: string } | null
  const backTo = state?.from?.startsWith('/players') ? state.from : '/players'

  const loadPlayer = useCallback(async (signal?: AbortSignal) => {
    if (!playerId) return
    setLoading(true)
    setError('')
    try {
      setPlayer(await apiRequest<Player>(`/players/${encodeURIComponent(playerId)}`, { signal }))
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === 'AbortError') return
      setPlayer(null)
      setError(errorMessage(requestError))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [playerId])

  useEffect(() => {
    const controller = new AbortController()
    void loadPlayer(controller.signal)
    return () => controller.abort()
  }, [loadPlayer])

  if (loading && !player) return <div className="players-page"><div className="player-empty"><strong>載入玩家資料中…</strong></div></div>
  if (!player) return <div className="players-page"><Link className="player-back" to={backTo}><ArrowLeft size={16} /> 返回玩家列表</Link><div className="player-empty" role="alert"><strong>無法載入此玩家</strong><span>{error || '找不到此玩家。'}</span></div></div>

  const canChangeStatus = player.status === 'active'
    ? hasPermission('player:ban')
    : player.status === 'banned' && hasPermission('player:unban')
  const playerPending = findPendingForPlayer(pendingStore.operations, player.id)

  return (
    <div className="players-page">
      <Link className="player-back" to={backTo}><ArrowLeft size={16} /> 返回玩家列表</Link>
      <div className="player-detail-heading"><div><div className="eyebrow">營運管理 / 玩家詳情</div><h1>{player.nickname}{player.is_demo_seed && <span className="seed-badge">系統預置</span>}</h1><p>{player.player_code} <StatusBadge status={player.status} /></p></div>
        <div className="gov-actions">
          {hasPermission('player:update')
            ? <button type="button" className="player-button-muted" onClick={() => { setMessage(''); setEditingEmail(true) }}>修改 Email</button>
            : <LockedActionButton className="player-button-muted" reason={permissionReason('player:update', '修改玩家 Email')}>修改 Email</LockedActionButton>}
          {canChangeStatus
            ? <button type="button" className={player.status === 'active' ? 'player-action-danger' : 'player-action-primary'} onClick={() => { setMessage(''); setOperation(player.status === 'active' ? 'banned' : 'active') }}>{player.status === 'active' ? '停權玩家' : '解除停權'}</button>
            : <LockedActionButton className={player.status === 'active' ? 'player-action-danger' : 'player-action-primary'} reason={player.status === 'suspended' ? '目前玩家狀態為暫停，無法在此執行停權或解除停權。' : permissionReason(player.status === 'active' ? 'player:ban' : 'player:unban', player.status === 'active' ? '停權玩家' : '解除玩家停權')}>{player.status === 'active' ? '停權玩家' : '解除停權'}</LockedActionButton>}
          {!hasPermission('player:delete')
            ? <LockedActionButton className="player-action-danger" reason={permissionReason('player:delete', '刪除玩家')}>刪除玩家</LockedActionButton>
            : player.is_demo_seed
              ? <LockedActionButton className="player-action-danger" reason="系統預置玩家不可刪除。請先新增自己的玩家，再測試刪除流程。">刪除玩家</LockedActionButton>
              : playerPending.length
                ? <LockedActionButton className="player-action-danger" reason={`此玩家有 ${playerPending.length} 筆待確認資產操作，請先完成結案再刪除玩家。`}>刪除玩家</LockedActionButton>
                : <button type="button" className="player-action-danger" onClick={() => { setMessage(''); setDeleting(true) }}>刪除玩家</button>}
        </div>
      </div>
      {player.is_demo_seed && <p className="asset-note">這是系統預置玩家：可查看、修改 Email、停權／解除停權與操作資產，但不可刪除。</p>}
      {message && <div className="player-success" role="status">{message}</div>}
      <section className="player-panel">
        <div className="player-panel-title"><Users size={18} /><h2>玩家基本資料</h2></div>
        <dl className="player-details-grid">
          {[['玩家代碼', player.player_code], ['系統識別碼', player.id], ['電子郵件', player.email ?? '—'], ['玩家等級', String(player.level)],
            ['註冊時間（UTC）', formatDate(player.registered_at)], ['最後登入（UTC）', formatDate(player.last_login_at)],
            ['更新時間（UTC）', formatDate(player.updated_at)], ['停權時間（UTC）', player.banned_at ? formatDate(player.banned_at) : '無'],
            ['停權原因', player.ban_reason ?? '無']].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </section>
      <PlayerAssets key={player.id} playerId={player.id} playerName={player.nickname} playerCode={player.player_code} />
      {editingEmail && <EmailDialog player={player} onClose={() => setEditingEmail(false)} onSaved={(updated) => { setPlayer(updated); setEditingEmail(false); setMessage('玩家 Email 已更新。') }} />}
      {deleting && <DeletePlayerDialog player={player} onClose={() => setDeleting(false)} onDeleted={() => navigate(backTo, { replace: true })} />}
      {operation && <StatusDialog player={player} operation={operation} onClose={() => setOperation(null)} onConfirm={async (reason) => {
        const endpoint = operation === 'banned' ? 'ban' : 'unban'
        const updated = await apiRequest<Player>(`/players/${player.id}/${endpoint}`, {
          method: 'POST',
          body: { reason },
        })
        setPlayer(updated)
        setMessage(operation === 'banned' ? '玩家已停權。' : '玩家已解除停權。')
        setOperation(null)
      }} />}
    </div>
  )
}

function StatusDialog({ player, operation, onClose, onConfirm }: {
  player: Player
  operation: 'active' | 'banned'
  onClose: () => void
  onConfirm: (reason: string) => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { element?.close() }
  }, [])
  const action = operation === 'banned' ? '停權' : '解除停權'
  return <dialog ref={dialog} className="player-dialog" onCancel={(event) => { event.preventDefault(); if (!submitting) onClose() }} aria-labelledby="player-dialog-title">
    <form onSubmit={async (event) => {
      event.preventDefault()
      if (!reason.trim() || submitting) return
      setSubmitting(true)
      setError('')
      try {
        await onConfirm(reason.trim())
      } catch (requestError) {
        setError(errorMessage(requestError))
        setSubmitting(false)
      }
    }}>
      <div className="eyebrow">玩家狀態異動</div><h2 id="player-dialog-title">確認{action}玩家</h2>
      <p>玩家 {player.nickname}（{player.player_code}）的狀態將改為「{statusLabels[operation]}」。</p>
      <label>操作原因<textarea required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="請填寫原因" disabled={submitting} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="player-dialog-actions"><button type="button" className="player-button-muted" onClick={onClose} disabled={submitting}>取消</button>
        <button type="submit" className={operation === 'banned' ? 'player-action-danger' : 'player-action-primary'} disabled={!reason.trim() || submitting}>{submitting ? '處理中…' : `確認${action}`}</button></div>
    </form>
  </dialog>
}



function EmailDialog({ player, onClose, onSaved }: { player: Player; onClose: () => void; onSaved: (player: Player) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const [email, setEmail] = useState(player.email ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <dialog ref={dialog} className="player-dialog" aria-labelledby="player-email-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={async (event) => {
      event.preventDefault(); if (busy) return
      setBusy(true); setError('')
      try {
        const updated = await apiRequest<Player>(`/players/${player.id}`, {
          method: 'PUT',
          body: { email: email.trim() || null },
        })
        onSaved(updated)
      } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
    }}>
      <div className="eyebrow">玩家資料</div><h2 id="player-email-title">修改 Email</h2>
      <p>只開放修改 Email；暱稱、等級、狀態與玩家代碼屬於遊戲擁有資料，不可在此修改。留空可清除 Email。</p>
      <label>電子郵件<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="player@example.com" disabled={busy} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="player-dialog-actions"><button type="button" className="player-button-muted" disabled={busy} onClick={onClose}>取消</button><button type="submit" className="player-action-primary" disabled={busy}>{busy ? '儲存中…' : '儲存 Email'}</button></div>
    </form>
  </dialog>
}

function DeletePlayerDialog({ player, onClose, onDeleted }: { player: Player; onClose: () => void; onDeleted: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  return <dialog ref={dialog} className="player-dialog" aria-labelledby="player-delete-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <div className="eyebrow">玩家資料</div><h2 id="player-delete-title">確認刪除玩家</h2>
    <p>確定刪除 {player.nickname}（{player.player_code}）？若已有資產或交易紀錄，後端可能拒絕刪除。</p>
    {error && <p role="alert">{error}</p>}
    <div className="player-dialog-actions">
      <button type="button" className="player-button-muted" disabled={busy} onClick={onClose}>取消</button>
      <button type="button" className="player-action-danger" disabled={busy} onClick={async () => {
        setBusy(true); setError('')
        try { await apiRequest<void>(`/players/${player.id}`, { method: 'DELETE' }); onDeleted() }
        catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
      }}>{busy ? '刪除中…' : '確認刪除'}</button>
    </div>
  </dialog>
}
