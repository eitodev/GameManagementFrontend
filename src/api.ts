export type PageResponse<T> = {
  items: T[]
  page: number
  page_size: number
  total: number
  pages: number
  total_pages?: number
}

export type CurrentAdmin = {
  id: string
  username: string
  email: string
  is_demo_seed?: boolean
  roles?: string[]
  permission_codes: string[]
}

export type AdminUser = {
  id: string
  username: string
  email: string
  is_demo_seed?: boolean
  created_at: string
  updated_at: string
}

export type Permission = {
  id: string
  code: string
  name: string
  description: string | null
  created_at: string
  updated_at: string
}

export type Role = {
  id: string
  name: string
  description: string | null
  is_system: boolean
  permissions: Permission[]
  created_at: string
  updated_at: string
}

export type DocumentRecord = {
  id: string
  title: string
  content: string
  is_demo_seed?: boolean
  created_at: string
  updated_at: string
}

export type PlayerStatus = 'active' | 'suspended' | 'banned'

export type Player = {
  id: string
  player_code: string
  email: string | null
  nickname: string
  level: number
  status: PlayerStatus
  registered_at: string
  last_login_at: string | null
  banned_at: string | null
  ban_reason: string | null
  banned_by: string | null
  is_demo_seed?: boolean
  created_at: string
  updated_at: string
}

export type ItemDefinition = {
  id: string
  code: string
  name: string
  description: string | null
  is_active: boolean
  is_stackable: boolean
  max_stack: number
  is_demo_seed?: boolean
  created_at: string
  updated_at: string
}

export type CurrencyDefinition = {
  id: string
  code: string
  name: string
  description: string | null
  is_active: boolean
  is_demo_seed?: boolean
  created_at: string
  updated_at: string
}

export type InventoryStack = {
  id: string
  player_id: string
  item_id: string
  item_code: string
  item_name: string
  is_stackable: boolean
  max_stack: number
  stack_index: number
  quantity: number
  created_at: string
  updated_at: string
}

export type PlayerCurrency = {
  player_id: string
  currency_id: string
  currency_code: string
  currency_name: string
  currency_is_active: boolean
  balance: number
  created_at: string | null
  updated_at: string | null
}

export type InventoryTransaction = {
  id: string
  operation_id: string
  player_id: string
  item_id: string
  transaction_type: 'grant' | 'remove' | 'adjust'
  quantity_delta: number
  balance_before: number
  balance_after: number
  reason: string
  operator_id: string | null
  request_id: string
  created_at: string
}

export type CurrencyTransaction = {
  id: string
  operation_id: string
  player_id: string
  currency_id: string
  transaction_type: 'grant' | 'consume' | 'adjust'
  amount_delta: number
  balance_before: number
  balance_after: number
  reason: string
  operator_id: string | null
  request_id: string
  created_at: string
}

export type AuditLog = {
  id: string
  actor_type: 'admin' | 'system' | 'ai_agent'
  actor_id: string | null
  represented_admin_id: string | null
  action: string
  resource_type: string
  resource_id: string | null
  old_values: Record<string, unknown> | null
  new_values: Record<string, unknown> | null
  status: 'success' | 'failure'
  ip_address: string | null
  user_agent: string | null
  request_id: string
  error_message: string | null
  created_at: string
}

type ApiErrorBody = {
  detail?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly requestId: string | null

  constructor(status: number, message: string, requestId: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.requestId = requestId
  }
}

let accessToken: string | null = null
let unauthorizedHandler: (() => void) | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return '無法連線到 API，請確認後端服務與 proxy 設定。'
    if (error.status === 403) return error.message || '權限不足，無法執行此操作。'
    if (error.status === 429) return '操作太頻繁，請稍後再試。'
    if (error.status === 404) return '找不到指定資料，可能已被移除。'
    if (error.status === 409) return error.message || '操作與目前資料狀態衝突。'
    if (error.status >= 500) {
      return error.requestId
        ? `伺服器發生錯誤（Request ID：${error.requestId}）。`
        : '伺服器發生錯誤，請稍後再試。'
    }
    return error.message
  }
  return '發生未預期錯誤，請稍後再試。'
}

function detailMessage(detail: unknown, status: number): string {
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const messages = detail.flatMap((entry) => {
      if (!entry || typeof entry !== 'object') return []
      const record = entry as Record<string, unknown>
      const location = Array.isArray(record.loc) ? record.loc.slice(1).join('.') : ''
      const message = typeof record.msg === 'string' ? record.msg : ''
      return message ? [`${location ? `${location}：` : ''}${message}`] : []
    })
    if (messages.length) return messages.join('；')
  }
  if (status === 401) return '登入已失效，請重新登入。'
  if (status === 403) return '權限不足。'
  if (status === 404) return '找不到指定資料。'
  if (status === 409) return '操作與目前資料狀態衝突。'
  return `API 請求失敗（HTTP ${status}）。`
}

function apiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined
  return (configured?.trim() || '/api/v1').replace(/\/$/, '')
}

export type QueryValue = string | number | boolean | null | undefined

export function withQuery(path: string, query: Record<string, QueryValue>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const suffix = params.toString()
  return suffix ? `${path}?${suffix}` : path
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  authenticated?: boolean
  notifyUnauthorized?: boolean
  signal?: AbortSignal
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  if (options.authenticated !== false && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, '無法連線到 API。')
  }

  const requestId = response.headers.get('X-Request-ID')
  if (!response.ok) {
    let body: ApiErrorBody | null = null
    try {
      body = await response.json() as ApiErrorBody
    } catch {
      body = null
    }
    const error = new ApiError(response.status, detailMessage(body?.detail, response.status), requestId)
    if (response.status === 401 && options.authenticated !== false && options.notifyUnauthorized !== false) unauthorizedHandler?.()
    throw error
  }

  if (response.status === 204) return undefined as T
  return await response.json() as T
}

async function finishLogin(accessTokenValue: string): Promise<CurrentAdmin> {
  setAccessToken(accessTokenValue)
  try {
    return await apiRequest<CurrentAdmin>('/auth/me', { notifyUnauthorized: false })
  } catch (error) {
    setAccessToken(null)
    throw error
  }
}

export async function login(username: string, password: string): Promise<CurrentAdmin> {
  const result = await apiRequest<{ access_token: string; token_type: string }>('/auth/login', {
    method: 'POST',
    authenticated: false,
    body: { username, password },
  })
  return finishLogin(result.access_token)
}

export type DemoAccount = 'showcase' | 'viewer'

export async function demoLogin(account: DemoAccount): Promise<CurrentAdmin> {
  const result = await apiRequest<{ access_token: string; token_type: string }>('/auth/demo-login', {
    method: 'POST',
    authenticated: false,
    body: { account },
  })
  return finishLogin(result.access_token)
}
