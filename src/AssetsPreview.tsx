import { summarizeInventory } from './inventorySummary'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, apiRequest, errorMessage, withQuery } from './api'
import type {
  CurrencyDefinition,
  CurrencyTransaction,
  InventoryStack,
  InventoryTransaction,
  ItemDefinition,
  PageResponse,
  Player,
  PlayerCurrency,
} from './api'
import { useAuth } from './auth'
import './assets-preview.css'
import './governance.css'
import { LockedActionButton, permissionReason } from './LockedAction'
import { movePlayerSearchHighlight } from './playerSearch'
import { useModalScrollLock } from './modalScrollLock'

type Kind = 'inventory' | 'currency'
type Action = 'grant' | 'remove' | 'adjust'

type AssetRow = {
  id: string
  code: string
  name: string
  quantity: number
  maxStack: number
  isActive: boolean
}

type HistoryEntry = {
  id: string
  kind: Kind
  assetName: string
  action: string
  before: number
  after: number
  delta: number
  reason: string
  at: string
  operationId: string
}

type Receipt = HistoryEntry

const actionLabels: Record<string, string> = {
  grant: '發放',
  remove: '扣除',
  consume: '消耗',
  adjust: '調整',
}

function number(value: number) {
  return value.toLocaleString('zh-TW')
}

async function loadInventory(playerId: string, signal?: AbortSignal): Promise<AssetRow[]> {
  const [items, firstPage] = await Promise.all([
    apiRequest<ItemDefinition[]>('/items', { signal }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 403) return []
      throw error
    }),
    apiRequest<PageResponse<InventoryStack>>(withQuery(`/players/${playerId}/inventory`, {
      page: 1,
      page_size: 100,
    }), { signal }),
  ])
  const stacks = [...firstPage.items]
  for (let page = 2; page <= firstPage.pages; page += 1) {
    const next = await apiRequest<PageResponse<InventoryStack>>(withQuery(`/players/${playerId}/inventory`, {
      page,
      page_size: 100,
    }), { signal })
    stacks.push(...next.items)
  }
  return summarizeInventory(stacks, items)
}

async function loadCurrencies(playerId: string, signal?: AbortSignal): Promise<AssetRow[]> {
  const balances = await apiRequest<PlayerCurrency[]>(`/players/${playerId}/currencies`, { signal })
  return balances.map((balance) => ({
    id: balance.currency_id,
    code: balance.currency_code,
    name: balance.currency_name,
    quantity: balance.balance,
    maxStack: 0,
    isActive: balance.currency_is_active,
  }))
}

async function loadHistory(playerId: string, canReadCurrencyHistory: boolean, signal?: AbortSignal): Promise<HistoryEntry[]> {
  const [inventory, currency, items, currencies] = await Promise.all([
    apiRequest<PageResponse<InventoryTransaction>>(withQuery(`/players/${playerId}/inventory/history`, {
      page: 1,
      page_size: 50,
    }), { signal }),
    canReadCurrencyHistory
      ? apiRequest<PageResponse<CurrencyTransaction>>(withQuery(`/players/${playerId}/currency-transactions`, {
          page: 1,
          page_size: 50,
        }), { signal })
      : Promise.resolve({ items: [], page: 1, page_size: 50, total: 0, pages: 0 }),
    apiRequest<ItemDefinition[]>('/items', { signal }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 403) return []
      throw error
    }),
    apiRequest<CurrencyDefinition[]>('/currencies', { signal }).catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 403) return []
      throw error
    }),
  ])
  const itemNames = new Map(items.map((item) => [item.id, item.name]))
  const currencyNames = new Map(currencies.map((currency) => [currency.id, currency.name]))
  return [
    ...inventory.items.map((entry): HistoryEntry => ({
      id: entry.id,
      kind: 'inventory',
      assetName: itemNames.get(entry.item_id) ?? entry.item_id,
      action: entry.transaction_type,
      before: entry.balance_before,
      after: entry.balance_after,
      delta: entry.quantity_delta,
      reason: entry.reason,
      at: entry.created_at,
      operationId: entry.operation_id,
    })),
    ...currency.items.map((entry): HistoryEntry => ({
      id: entry.id,
      kind: 'currency',
      assetName: currencyNames.get(entry.currency_id) ?? entry.currency_id,
      action: entry.transaction_type,
      before: entry.balance_before,
      after: entry.balance_after,
      delta: entry.amount_delta,
      reason: entry.reason,
      at: entry.created_at,
      operationId: entry.operation_id,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at))
}

export function PlayerAssets({ playerId, playerName }: { playerId: string; playerName: string }) {
  const { hasPermission } = useAuth()
  const [kind, setKind] = useState<Kind>('inventory')
  const [showHistory, setShowHistory] = useState(false)
  const [inventory, setInventory] = useState<AssetRow[]>([])
  const [currencies, setCurrencies] = useState<AssetRow[]>([])
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<AssetRow | null>(null)
  const [pickingItem, setPickingItem] = useState(false)
  const [grantOnly, setGrantOnly] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true)
    setError('')
    try {
      const [inventoryResult, currencyResult, historyResult] = await Promise.allSettled([
        loadInventory(playerId, signal),
        loadCurrencies(playerId, signal),
        loadHistory(playerId, hasPermission('currency_transaction:read'), signal),
      ])
      const failures: string[] = []
      if (inventoryResult.status === 'fulfilled') setInventory(inventoryResult.value)
      else if (!(inventoryResult.reason instanceof DOMException && inventoryResult.reason.name === 'AbortError')) failures.push(`背包：${errorMessage(inventoryResult.reason)}`)
      if (currencyResult.status === 'fulfilled') setCurrencies(currencyResult.value)
      else if (!(currencyResult.reason instanceof DOMException && currencyResult.reason.name === 'AbortError')) failures.push(`貨幣：${errorMessage(currencyResult.reason)}`)
      if (historyResult.status === 'fulfilled') setHistory(historyResult.value)
      else if (!(historyResult.reason instanceof DOMException && historyResult.reason.name === 'AbortError')) failures.push(`歷史：${errorMessage(historyResult.reason)}`)
      if (failures.length) setError(failures.join('；'))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [hasPermission, playerId])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load])

  const assets = kind === 'inventory' ? inventory : currencies
  const canMutate = kind === 'inventory'
    ? hasPermission('inventory:grant') || hasPermission('inventory:remove') || hasPermission('inventory:adjust')
    : hasPermission('player_currency:grant') || hasPermission('player_currency:consume') || hasPermission('player_currency:adjust')

  return <section className="asset-panel">
    <div className="asset-heading"><div><div className="eyebrow">玩家資產</div><h2>資產與異動紀錄</h2></div><span className="asset-tag">API 即時資料</span></div>
    <div className="asset-tabs" role="tablist" aria-label="資產分類">
      {(['inventory', 'currency', 'history'] as const).map((tab) => <button key={tab} type="button" role="tab" aria-selected={showHistory ? tab === 'history' : tab === kind}
        className={(showHistory ? tab === 'history' : tab === kind) ? 'asset-tab-active' : ''} onClick={() => { if (tab !== 'history') setKind(tab); setShowHistory(tab === 'history'); setReceipt(null) }}>
        {tab === 'inventory' ? '玩家背包' : tab === 'currency' ? '貨幣餘額' : '異動歷史'}
      </button>)}
    </div>
    {error && <p className="asset-note" role="alert">{error}</p>}
    {!showHistory && kind === 'inventory' && <div className="asset-toolbar">
      {hasPermission('inventory:grant')
        ? <button type="button" className="asset-primary" disabled={loading} onClick={() => setPickingItem(true)}>發放道具</button>
        : <LockedActionButton className="asset-primary" reason={permissionReason('inventory:grant', '發放道具')}>發放道具</LockedActionButton>}
    </div>}
    {loading ? <p className="asset-note">載入資產資料中…</p> : showHistory ? <div className="asset-history">
      {history.length ? history.map((entry) => <div className="asset-history-row" key={entry.id}>
        <div><strong>{entry.assetName} · {actionLabels[entry.action] ?? entry.action}</strong><small>{entry.reason} · {new Date(entry.at).toLocaleString('zh-TW', { timeZone: 'UTC' })} UTC</small></div>
        <span>{number(entry.before)} → {number(entry.after)}</span>
      </div>) : <p className="asset-note">尚無資產異動紀錄。</p>}
    </div> : assets.length ? <div className="asset-table-wrap"><table className="asset-table">
      <thead><tr><th>資產</th><th>{kind === 'inventory' ? '總持有量' : '餘額'}</th>{kind === 'inventory' && <th>堆疊</th>}<th>操作</th></tr></thead>
      <tbody>{assets.map((asset) => {
        const stacks = asset.maxStack > 0 ? Math.ceil(asset.quantity / asset.maxStack) : 0
        return <tr key={asset.id}><td><strong>{asset.name}</strong><small>{asset.code}{asset.isActive ? '' : ' · 已停用'}</small></td><td>{number(asset.quantity)}</td>
          {kind === 'inventory' && <td><details><summary>{number(stacks)} 組 · 每組上限 {number(asset.maxStack)}</summary>{stacks > 0 && <span>滿組 {number(Math.floor(asset.quantity / asset.maxStack))} 組{asset.quantity % asset.maxStack > 0 ? `，另有 ${number(asset.quantity % asset.maxStack)}` : ''}</span>}</details></td>}
          <td>{canMutate && asset.isActive
            ? <button type="button" className="asset-button" onClick={() => { setReceipt(null); setGrantOnly(false); setEditing(asset) }}>異動</button>
            : <LockedActionButton className="asset-button" reason={!asset.isActive ? '此資產定義已停用，無法執行異動。' : permissionReason(kind === 'inventory' ? 'inventory:grant / inventory:remove / inventory:adjust' : 'player_currency:grant / player_currency:consume / player_currency:adjust', '異動玩家資產')}>異動</LockedActionButton>}</td></tr>
      })}</tbody>
    </table></div> : <p className="asset-note">{kind === 'inventory' ? '尚未持有任何物品。' : '目前沒有貨幣餘額。'}</p>}
    {receipt && <div className="asset-receipt" role="status"><strong>資產異動完成 · {actionLabels[receipt.action] ?? receipt.action}</strong>
      <span>{receipt.assetName}　{number(receipt.before)} → {number(receipt.after)}</span>
      <span>原因：{receipt.reason}</span>
      <span>Operation ID：{receipt.operationId}</span></div>}
    {pickingItem && <ItemPicker inventory={inventory} onClose={() => setPickingItem(false)} onSelect={(asset) => {
      setPickingItem(false)
      setReceipt(null)
      setGrantOnly(true)
      setEditing(asset)
    }} />}
    {editing && <AssetDialog
      grantOnly={grantOnly}
      kind={kind}
      asset={editing}
      playerId={playerId}
      playerName={playerName}
      onClose={() => setEditing(null)}
      onConfirm={async (entry) => {
        setReceipt(entry)
        setEditing(null)
        await load()
      }}
    />}
  </section>
}

type PendingOperation = {
  endpoint: string
  body: Record<string, unknown>
  operationId: string
}

function AssetDialog({ kind, asset, playerId, playerName, onClose, onConfirm, grantOnly }: {
  grantOnly: boolean
  kind: Kind
  asset: AssetRow
  playerId: string
  playerName: string
  onClose: () => void
  onConfirm: (entry: Receipt) => Promise<void>
}) {
  const { hasPermission } = useAuth()
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const availableActions = useMemo<Action[]>(() => {
    if (kind === 'inventory') {
      return [
        ...(hasPermission('inventory:grant') ? ['grant' as const] : []),
        ...(hasPermission('inventory:remove') ? ['remove' as const] : []),
        ...(hasPermission('inventory:adjust') ? ['adjust' as const] : []),
      ]
    }
    return [
      ...(hasPermission('player_currency:grant') ? ['grant' as const] : []),
      ...(hasPermission('player_currency:consume') ? ['remove' as const] : []),
      ...(hasPermission('player_currency:adjust') ? ['adjust' as const] : []),
    ]
  }, [hasPermission, kind])
  const [action, setAction] = useState<Action>(grantOnly ? 'grant' : availableActions[0] ?? 'grant')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<PendingOperation | null>(null)
  const [pendingLocked, setPendingLocked] = useState(false)

  const value = Number(amount)
  const after = action === 'grant' ? asset.quantity + value : action === 'remove' ? asset.quantity - value : value
  const maxAmount = kind === 'inventory' ? 10000 : Number.MAX_SAFE_INTEGER
  const validAmount = amount.trim() !== '' && Number.isSafeInteger(value) &&
    value >= (action === 'adjust' ? 0 : 1) &&
    (action === 'adjust' ? Math.abs(value - asset.quantity) <= maxAmount : value <= maxAmount) &&
    after >= 0 && Number.isSafeInteger(after) && after !== asset.quantity
  const valid = validAmount && Boolean(reason.trim())

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  function buildPending(): PendingOperation {
    const operationId = crypto.randomUUID()
    const trimmedReason = reason.trim()
    if (kind === 'inventory') {
      const endpointAction = action
      const body = action === 'adjust'
        ? { operation_id: operationId, quantity_delta: value - asset.quantity, reason: trimmedReason }
        : { operation_id: operationId, quantity: value, reason: trimmedReason }
      return {
        operationId,
        endpoint: `/players/${playerId}/inventory/items/${asset.id}/${endpointAction}`,
        body,
      }
    }
    const endpointAction = action === 'remove' ? 'consume' : action
    const body = action === 'adjust'
      ? { operation_id: operationId, amount_delta: value - asset.quantity, reason: trimmedReason }
      : { operation_id: operationId, amount: value, reason: trimmedReason }
    return {
      operationId,
      endpoint: `/players/${playerId}/currencies/${asset.id}/${endpointAction}`,
      body,
    }
  }

  async function submit(operation: PendingOperation) {
    setSubmitting(true)
    setError('')
    try {
      if (kind === 'inventory') {
        const result = await apiRequest<InventoryTransaction>(operation.endpoint, {
          method: 'POST',
          body: operation.body,
        })
        await onConfirm({
          id: result.id,
          kind,
          assetName: asset.name,
          action: result.transaction_type,
          before: result.balance_before,
          after: result.balance_after,
          delta: result.quantity_delta,
          reason: result.reason,
          at: result.created_at,
          operationId: result.operation_id,
        })
      } else {
        const result = await apiRequest<CurrencyTransaction>(operation.endpoint, {
          method: 'POST',
          body: operation.body,
        })
        await onConfirm({
          id: result.id,
          kind,
          assetName: asset.name,
          action: result.transaction_type,
          before: result.balance_before,
          after: result.balance_after,
          delta: result.amount_delta,
          reason: result.reason,
          at: result.created_at,
          operationId: result.operation_id,
        })
      }
    } catch (requestError) {
      setPending(operation)
      if (requestError instanceof ApiError && (requestError.status === 0 || requestError.status >= 500 || requestError.status === 409)) setPendingLocked(true)
      if (requestError instanceof ApiError && (requestError.status === 0 || requestError.status >= 500)) {
        setError('送出結果不明。請使用同一個 Operation ID 重試，不要建立新操作。')
      } else if (requestError instanceof ApiError && requestError.status === 409) {
        setError(`${errorMessage(requestError)} 此 Operation ID 已保留，請勿換新 ID 重送。`)
      } else {
        setError(errorMessage(requestError))
      }
      setSubmitting(false)
    }
  }

  const actionLabel = kind === 'currency' && action === 'remove' ? '消耗' : actionLabels[action]

  return <dialog ref={dialog} className="asset-dialog" onCancel={(event) => { event.preventDefault(); if (!submitting) onClose() }} aria-labelledby="asset-dialog-title">
    <div className="eyebrow">資產異動</div>
    <h2 id="asset-dialog-title">{grantOnly ? (confirming ? '確認發放道具' : '設定發放道具') : (confirming ? '確認異動' : '設定資產異動')}</h2>
    <p>{playerName} · {asset.name}</p>
    {confirming ? <>
      <div className="asset-preview-balance"><span>異動前後</span><strong>{number(asset.quantity)} → {number(after)}</strong></div>
      <p>操作：{actionLabel}<br />原因：{reason.trim()}</p>
      {pending && <p className="asset-note">Operation ID：{pending.operationId}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="asset-dialog-actions">
        {!pendingLocked && <button type="button" className="asset-button" disabled={submitting} onClick={() => { setConfirming(false); setError('') }}>返回修改</button>}
        <button type="button" className="asset-primary" disabled={submitting} onClick={() => void submit(pending ?? buildPending())}>
          {submitting ? '送出中…' : pending ? '以相同 Operation ID 重試' : '確認異動'}
        </button>
      </div>
    </> : <form onSubmit={(event) => {
      event.preventDefault()
      if (!valid) return
      if (!pendingLocked) setPending(null)
      setError('')
      setConfirming(true)
    }}>
      {grantOnly ? <p>操作類型：發放</p> : <label>操作類型<select value={action} onChange={(event) => setAction(event.target.value as Action)}>
        {availableActions.map((available) => <option value={available} key={available}>
          {kind === 'currency' && available === 'remove' ? '消耗' : actionLabels[available]}
        </option>)}
      </select></label>}
      <label>{action === 'adjust' ? '目標數量' : '異動數量'}<input type="number" min={action === 'adjust' ? 0 : 1} max={kind === 'inventory' && action !== 'adjust' ? 10000 : undefined} step={1} required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <label>操作原因<textarea required maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      {amount && after < 0 && <p role="alert">數量不足，無法執行此操作。</p>}
      {amount && !validAmount && after >= 0 && <p role="alert">請輸入有效整數；調整後數量不可與目前相同。</p>}
      <div className="asset-preview-balance"><span>目前數量 → 預覽</span><strong>{number(asset.quantity)} → {amount ? number(after) : '—'}</strong></div>
      <div className="asset-dialog-actions"><button type="button" className="asset-button" onClick={onClose}>取消</button>
        <button type="submit" className="asset-primary" disabled={!valid}>下一步</button></div>
    </form>}
    {confirming && <button type="button" className="asset-cancel" disabled={submitting} onClick={onClose}>取消操作</button>}
  </dialog>
}

export function AssetLookup({ kind }: { kind: Kind }) {
  const [query, setQuery] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [totalPlayers, setTotalPlayers] = useState(0)
  const [selected, setSelected] = useState('')
  const [highlighted, setHighlighted] = useState(-1)
  const [assets, setAssets] = useState<AssetRow[]>([])
  const [loadingPlayers, setLoadingPlayers] = useState(false)
  const [loadingAssets, setLoadingAssets] = useState(false)
  const [error, setError] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const listboxId = `player-search-results-${kind}`
  const statusLabels: Record<Player['status'], string> = {
    active: '正常',
    suspended: '暫停',
    banned: '停權',
  }

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoadingPlayers(true)
      setError('')
      apiRequest<PageResponse<Player>>(withQuery('/players', {
        page: 1,
        page_size: 50,
        keyword: query.trim() || undefined,
        sort_by: 'created_at',
        sort_order: 'desc',
      }), { signal: controller.signal })
        .then((result) => {
          setPlayers(result.items)
          setTotalPlayers(result.total)
          setHighlighted(result.items.length ? 0 : -1)
        })
        .catch((requestError: unknown) => {
          if (requestError instanceof DOMException && requestError.name === 'AbortError') return
          setPlayers([])
          setTotalPlayers(0)
          setHighlighted(-1)
          setError(errorMessage(requestError))
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoadingPlayers(false)
        })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const player = players.find((entry) => entry.id === selected)

  useEffect(() => {
    if (highlighted < 0) return
    document.getElementById(`${listboxId}-option-${highlighted}`)?.scrollIntoView({ block: 'nearest' })
  }, [highlighted, listboxId])

  useEffect(() => {
    if (!selected) {
      setAssets([])
      return
    }
    const controller = new AbortController()
    setLoadingAssets(true)
    setError('')
    const request = kind === 'inventory'
      ? loadInventory(selected, controller.signal)
      : loadCurrencies(selected, controller.signal)
    request
      .then(setAssets)
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setAssets([])
        setError(errorMessage(requestError))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingAssets(false)
      })
    return () => controller.abort()
  }, [kind, selected])

  const selectPlayer = (entry: Player, index: number) => {
    setSelected(entry.id)
    setHighlighted(index)
  }

  const clearSelection = () => {
    setSelected('')
    setAssets([])
    searchInputRef.current?.focus()
  }

  return <div className="asset-lookup">
    <div className="asset-heading"><div><div className="eyebrow">資產管理</div><h1>{kind === 'inventory' ? '玩家背包查詢' : '玩家貨幣查詢'}</h1></div><span className="asset-tag">API 即時資料</span></div>
    <section className="asset-panel"><h2>選擇玩家</h2>
      <label htmlFor={`${listboxId}-input`}>搜尋玩家</label>
      <input
        id={`${listboxId}-input`}
        ref={searchInputRef}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={players.length > 0}
        aria-controls={listboxId}
        aria-activedescendant={highlighted >= 0 ? `${listboxId}-option-${highlighted}` : undefined}
        value={query}
        onChange={(event) => { setQuery(event.target.value); setSelected(''); setHighlighted(-1) }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setHighlighted((current) => movePlayerSearchHighlight(current, players.length, event.key === 'ArrowDown' ? 1 : -1))
          } else if (event.key === 'Enter' && highlighted >= 0 && players[highlighted]) {
            event.preventDefault()
            selectPlayer(players[highlighted], highlighted)
          }
        }}
        placeholder="玩家代碼、暱稱或電子郵件"
      />
      <p className="asset-note" role="status" aria-live="polite">
        {loadingPlayers ? '搜尋玩家中…' : error ? '玩家搜尋失敗。' : players.length
          ? `找到 ${number(totalPlayers)} 位玩家${totalPlayers > players.length ? `，顯示前 ${number(players.length)} 位` : ''}，點選一位玩家即可查看資產。`
          : '沒有符合條件的玩家。'}
      </p>
      {error && <p className="asset-note asset-error" role="alert">{error}</p>}
      {players.length > 0 && <div id={listboxId} className="player-search-results" role="listbox" aria-label="玩家搜尋結果">
        {players.map((entry, index) => {
          const isSelected = entry.id === selected
          const isHighlighted = index === highlighted
          return <button
            id={`${listboxId}-option-${index}`}
            type="button"
            role="option"
            aria-selected={isSelected}
            className={`player-search-result${isHighlighted ? ' player-search-result-highlighted' : ''}${isSelected ? ' player-search-result-selected' : ''}`}
            key={entry.id}
            onMouseEnter={() => setHighlighted(index)}
            onFocus={() => setHighlighted(index)}
            onClick={() => selectPlayer(entry, index)}
          >
            <span className="player-search-result-main">
              <strong>{entry.player_code} · {entry.nickname}</strong>
              <small>{entry.email || '未設定電子郵件'}</small>
            </span>
            <span className="player-search-result-meta">
              <span>Lv. {entry.level}</span>
              <span>{statusLabels[entry.status]}</span>
              {isSelected && <strong>已選擇</strong>}
            </span>
          </button>
        })}
      </div>}
      {player && <div className="player-search-selected" role="status">
        <span>目前玩家：<strong>{player.player_code} · {player.nickname}</strong></span>
        <button type="button" className="asset-button" onClick={clearSelection}>更換玩家</button>
      </div>}
    </section>
    {player && <section className="asset-panel"><h2>{player.nickname} · 資產摘要</h2>
      {loadingAssets ? <p className="asset-note">載入資產中…</p> : assets.length ? assets.map((asset) => (
        <div className="asset-history-row" key={asset.id}><strong>{asset.name}</strong><span>{number(asset.quantity)}</span></div>
      )) : <p className="asset-note">{kind === 'inventory' ? '尚未持有任何物品。' : '目前沒有貨幣餘額。'}</p>}
      <Link className="asset-primary asset-link" to={'/players/' + player.id}>前往玩家詳情操作</Link>
    </section>}
  </div>
}

function ItemPicker({ inventory, onClose, onSelect }: {
  inventory: AssetRow[]; onClose: () => void; onSelect: (asset: AssetRow) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const [items, setItems] = useState<ItemDefinition[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')
    void apiRequest<ItemDefinition[]>('/items', { signal: controller.signal })
      .then((result) => { if (!controller.signal.aborted) setItems(result.filter((item) => item.is_active)) })
      .catch((requestError: unknown) => { if (!controller.signal.aborted) setError(errorMessage(requestError)) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [attempt])
  const matching = items.filter((item) => (item.name + ' ' + item.code).toLowerCase().includes(query.trim().toLowerCase()))
  return <dialog ref={dialog} className="asset-dialog item-picker" aria-labelledby="item-picker-title"
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="eyebrow">玩家背包</div><h2 id="item-picker-title">選擇發放道具</h2>
    <p>從啟用中的道具目錄選擇，玩家尚未持有的道具也可以發放。</p>
    <label>搜尋道具<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="道具名稱或代碼" /></label>
    {loading ? <p role="status">載入道具目錄中…</p> : error ? <div><p role="alert">無法載入道具目錄：{error}</p>
      <button className="asset-button" type="button" onClick={() => setAttempt((value) => value + 1)}>重新載入</button></div> :
      matching.length ? <ul className="item-picker-list">{matching.map((item) => {
        const quantity = inventory.find((row) => row.id === item.id)?.quantity ?? 0
        return <li key={item.id}><div><strong>{item.name}</strong><small>{item.code} · 目前持有 {number(quantity)}</small></div>
          <button type="button" className="asset-button" onClick={() => onSelect({
            id: item.id, code: item.code, name: item.name, quantity, maxStack: item.max_stack, isActive: item.is_active,
          })}>選擇</button></li>
      })}</ul> : <p>沒有符合條件的啟用道具。</p>}
    <div className="asset-dialog-actions"><button className="asset-button" type="button" onClick={onClose}>取消</button></div>
  </dialog>
}

