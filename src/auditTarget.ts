export interface AuditTargetSource {
  action: string
  resource_type: string
  resource_id: string | null
}

export const AUDIT_RESOURCE_TYPE_LABELS: Record<string, string> = {
  player: '玩家',
  role: '角色',
  admin_user: '管理員',
  item: '道具',
  item_definition: '道具定義',
  currency: '貨幣',
  currency_definition: '貨幣定義',
  document: '營運筆記',
  security: '安全事件',
  player_inventory: '玩家背包',
  inventory: '玩家背包',
  player_item: '玩家道具',
  player_currency: '玩家貨幣',
  currency_transaction: '貨幣交易',
  inventory_transaction: '道具交易',
  permission: 'Permission',
  audit_log: '稽核紀錄',
}

const SECURITY_ACTION_LABELS: Record<string, string> = {
  'auth.demo_login': '展示帳號登入',
  'auth.login': '登入',
  'auth.authentication_failure': '身分驗證失敗',
  'auth.authorization_failure': '權限不足',
}

export function auditResourceTypeLabel(resourceType: string): string {
  return AUDIT_RESOURCE_TYPE_LABELS[resourceType] ?? resourceType
}

export function shortenAuditResourceId(resourceId: string): string {
  if (resourceId.length <= 17) return resourceId
  return `${resourceId.slice(0, 8)}…${resourceId.slice(-8)}`
}

export function securityAuditLabel(action: string): string {
  return SECURITY_ACTION_LABELS[action] ?? action
}

export function formatAuditTarget(
  source: AuditTargetSource,
  options: { full?: boolean } = {},
): string {
  const typeLabel = auditResourceTypeLabel(source.resource_type)
  if (source.resource_type === 'security' && !source.resource_id) {
    return `${typeLabel}：${securityAuditLabel(source.action)}`
  }
  if (!source.resource_id) return `${typeLabel}：無識別碼`
  const id = options.full ? source.resource_id : shortenAuditResourceId(source.resource_id)
  return `${typeLabel}：${id}`
}

export function auditTargetTitle(source: AuditTargetSource): string {
  return source.resource_id
    ? `${source.resource_type}：${source.resource_id}`
    : `${source.resource_type}：${source.action}`
}
