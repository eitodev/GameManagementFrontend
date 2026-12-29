import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'

export const UNAVAILABLE_ACTION_EVENT = 'showcase-unavailable-action'

export function permissionReason(permission: string, action: string) {
  return `權限不足：目前帳號缺少 ${permission}，無法${action}。`
}

export function LockedActionButton({
  children,
  reason,
  className = '',
}: {
  children: ReactNode
  reason: string
  className?: string
}) {
  return (
    <button
      type="button"
      className={`${className} locked-action`}
      aria-disabled="true"
      title={reason}
      onClick={() => window.dispatchEvent(new CustomEvent(UNAVAILABLE_ACTION_EVENT, { detail: reason }))}
    >
      <Lock size={13} aria-hidden="true" />
      {children}
    </button>
  )
}
