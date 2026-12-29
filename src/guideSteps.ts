export interface GuideStep {
  title: string
  description: string
  path: string
  linkLabel: string
  permission: string
  lockedAction: string
}

// Permissions match the sidebar navigation and route guards in App.tsx exactly,
// so the guide never sends an account somewhere the router would reject.
export const GUIDE_STEPS: GuideStep[] = [
  {
    title: '建立玩家並操作資產',
    description: '新增玩家，進入詳情發放貨幣或道具，再查看交易歷史。',
    path: '/players',
    linkLabel: '前往玩家管理 →',
    permission: 'player:read',
    lockedAction: '查看玩家管理',
  },
  {
    title: '建立目錄定義',
    description: '新增道具或貨幣，修改、停用或刪除自己建立的定義；系統預置目錄會顯示系統預置徽章。',
    path: '/catalog',
    linkLabel: '前往遊戲目錄 →',
    permission: 'item:read',
    lockedAction: '查看遊戲目錄',
  },
  {
    title: '驗證 RBAC',
    description: '建立自訂角色與管理員，指派 Permission，再用新帳號登入確認權限即時生效。',
    path: '/roles',
    linkLabel: '前往角色管理 →',
    permission: 'role:read',
    lockedAction: '查看角色管理',
  },
  {
    title: '追蹤稽核紀錄',
    description: '回到稽核頁，找到剛才的資產、玩家或權限異動與異動前後內容。',
    path: '/audit-logs',
    linkLabel: '查看稽核紀錄 →',
    permission: 'audit_log:read',
    lockedAction: '查看稽核紀錄',
  },
]

export interface ResolvedGuideStep extends GuideStep {
  accessible: boolean
}

export function resolveGuideSteps(hasPermission: (permission: string) => boolean): ResolvedGuideStep[] {
  return GUIDE_STEPS.map((step) => ({ ...step, accessible: hasPermission(step.permission) }))
}

export function guideStepLockedReason(step: GuideStep): string {
  return `權限不足：目前帳號缺少 ${step.permission}，無法${step.lockedAction}。切換 Showcase 帳號可完整體驗這一步。`
}
