export type PermissionLabelSource = {
  code: string
  name?: string | null
  description?: string | null
}

export const PERMISSION_DESCRIPTIONS_ZH_TW: Record<string, string> = {
  'admin:read': '查看管理員與其角色指派。',
  'admin:create': '建立管理員帳號。',
  'admin:update': '修改管理員帳號資料。',
  'admin:delete': '刪除管理員帳號。',
  'admin:roles:assign': '指派或移除其他管理員的非系統角色。',
  'role:read': '查看角色與其 Permission 指派。',
  'role:create': '建立自訂角色。',
  'role:update': '修改自訂角色與其 Permission。',
  'role:delete': '刪除尚未指派給管理員的自訂角色。',
  'permission:read': '查看 Permission 清單。',
  'audit_log:read': '查看營運與安全稽核紀錄。',
  'player:read': '查看與搜尋玩家。',
  'player:create': '建立玩家。',
  'player:update': '修改玩家資料。',
  'player:ban': '停權玩家帳號並記錄原因。',
  'player:unban': '解除玩家停權並記錄原因。',
  'player:delete': '刪除玩家。',
  'document:read': '查看營運筆記。',
  'document:create': '建立營運筆記。',
  'document:update': '修改營運筆記。',
  'document:delete': '刪除營運筆記。',
  'item:read': '查看道具定義。',
  'item:create': '建立道具定義。',
  'item:update': '修改道具定義內容與啟用狀態。',
  'item:delete': '刪除道具定義。',
  'currency:read': '查看貨幣定義。',
  'currency:create': '建立貨幣定義。',
  'currency:update': '修改貨幣定義內容與啟用狀態。',
  'currency:delete': '刪除貨幣定義。',
  'player_currency:read': '查看玩家貨幣餘額。',
  'player_currency:grant': '發放貨幣給玩家。',
  'player_currency:consume': '扣除玩家貨幣。',
  'player_currency:adjust': '調整玩家貨幣餘額。',
  'currency_transaction:read': '查看玩家貨幣交易紀錄。',
  'inventory:read': '查看玩家背包與其交易紀錄。',
  'inventory:grant': '發放道具給玩家。',
  'inventory:remove': '移除玩家道具。',
  'inventory:adjust': '調整玩家道具數量。',
}

export const PERMISSION_GROUP_LABELS_ZH_TW: Record<string, string> = {
  admin: '管理員',
  role: '角色',
  permission: 'Permission',
  audit_log: '稽核紀錄',
  player: '玩家',
  document: '營運筆記',
  item: '道具目錄',
  currency: '貨幣目錄',
  player_currency: '玩家貨幣',
  currency_transaction: '貨幣交易',
  inventory: '玩家背包',
}

export function permissionDescription(permission: PermissionLabelSource): string {
  return PERMISSION_DESCRIPTIONS_ZH_TW[permission.code]
    ?? permission.description
    ?? permission.name
    ?? permission.code
}

export function permissionGroupLabel(group: string): string {
  const label = PERMISSION_GROUP_LABELS_ZH_TW[group]
  return label ? `${label} ${group}` : group
}

export function matchesPermissionSearch(permission: PermissionLabelSource, query: string): boolean {
  const normalizedQuery = query.trim().toLocaleLowerCase('zh-TW')
  if (!normalizedQuery) return true
  const group = permission.code.split(':')[0]
  const searchable = [
    permission.code,
    permissionDescription(permission),
    permissionGroupLabel(group),
    permission.description ?? '',
    permission.name ?? '',
  ].join(' ').toLocaleLowerCase('zh-TW')
  return searchable.includes(normalizedQuery)
}
