import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Eye, KeyRound, Search, ShieldCheck, UserCog, Users, X } from 'lucide-react'
import { apiRequest, errorMessage, withQuery } from './api'
import type { AdminUser, PageResponse, Permission, Role } from './api'
import { useAuth } from './auth'
import './governance.css'
import { LockedActionButton, permissionReason } from './LockedAction'
import { matchesPermissionSearch, permissionDescription, permissionGroupLabel } from './permissionLabels'
import { useModalScrollLock } from './modalScrollLock'

function SeedBadge() {
  return <span className="seed-badge" title="系統預先建立的展示基準資料">系統預置</span>
}

function Dialog({ title, children, footer, closeDisabled = false, onClose }: {
  title: string
  children: ReactNode
  footer?: ReactNode
  closeDisabled?: boolean
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="gov-dialog"
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); if (!closeDisabled) onClose() }}
      onClick={(event) => {
        if (closeDisabled || event.target !== ref.current) return
        const rect = ref.current.getBoundingClientRect()
        const clickedBackdrop = event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom
        if (clickedBackdrop) onClose()
      }}
    >
      <div className="gov-dialog-header">
        <h2>{title}</h2>
        <button type="button" className="gov-dialog-close" aria-label="關閉視窗" disabled={closeDisabled} onClick={onClose}>
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <div className="gov-dialog-body">{children}</div>
      {footer && <div className="gov-dialog-footer">{footer}</div>}
    </dialog>
  )
}

function PermissionSearch({ query, total, visible, onChange }: {
  query: string
  total: number
  visible: number
  onChange: (query: string) => void
}) {
  return (
    <div className="gov-permission-search">
      <label>
        <span>搜尋 Permission</span>
        <span className="gov-permission-search-input">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            placeholder="輸入 code 或中文關鍵字，例如 player:delete、刪除玩家"
            onChange={(event) => onChange(event.target.value)}
          />
        </span>
      </label>
      <span className="gov-note" role="status">共 {total} 個 Permission{query.trim() ? `，符合 ${visible} 個` : ''}</span>
    </div>
  )
}

type AdminWithRoles = AdminUser & { roles: Role[] }

export function AdminUsersPage() {
  const { admin: currentAdmin, hasPermission } = useAuth()
  const [admins, setAdmins] = useState<AdminWithRoles[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<AdminWithRoles | null | undefined>(undefined)
  const [assigning, setAssigning] = useState<AdminWithRoles | null>(null)
  const [deleting, setDeleting] = useState<AdminWithRoles | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [adminPage, roleList] = await Promise.all([
        apiRequest<PageResponse<AdminUser>>(withQuery('/admin-users', { page: 1, page_size: 100 })),
        hasPermission('role:read') ? apiRequest<Role[]>('/roles') : Promise.resolve([]),
      ])
      const withRoles = await Promise.all(adminPage.items.map(async (admin) => ({
        ...admin,
        roles: await apiRequest<Role[]>(`/admin-users/${admin.id}/roles`).catch(() => []),
      })))
      setAdmins(withRoles)
      setRoles(roleList)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [hasPermission])

  useEffect(() => { void load() }, [load])

  async function afterChange(message: string) {
    setNotice(message)
    setEditor(undefined)
    setAssigning(null)
    setDeleting(null)
    await load()
  }

  return (
    <div className="gov-page">
      <div className="gov-heading">
        <div>
          <div className="eyebrow">管理治理 / 管理員</div>
          <h1>管理員管理</h1>
          <p>建立訪客管理員、編輯帳號並指派自訂角色。Showcase、Viewer、Super Admin 等受保護帳號不可修改或刪除；Super Admin 與 Demo Showcase 也不能透過介面指派。</p>
        </div>
        {hasPermission('admin:create')
          ? <button type="button" className="gov-primary" onClick={() => setEditor(null)}>新增管理員</button>
          : <LockedActionButton className="gov-primary" reason={permissionReason('admin:create', '新增管理員')}>新增管理員</LockedActionButton>}
      </div>
      {notice && <p className="gov-success" role="status">{notice}</p>}
      <section className="gov-panel">
        <div className="gov-toolbar"><h2><Users size={18} /> 管理員列表</h2><span className="gov-note">{loading ? '載入中…' : `共 ${admins.length} 位`}</span></div>
        {error ? <div className="gov-empty" role="alert"><strong>無法載入管理員</strong><span>{error}</span></div>
          : loading && !admins.length ? <div className="gov-empty"><strong>載入管理員中…</strong></div>
          : admins.length ? (
            <div className="gov-table-wrap"><table className="gov-table">
              <thead><tr><th>帳號</th><th>角色</th><th>建立時間</th><th>操作</th></tr></thead>
              <tbody>{admins.map((admin) => {
                const protectedAdmin = Boolean(admin.is_demo_seed)
                const isSelf = admin.id === currentAdmin?.id
                return (
                  <tr key={admin.id}>
                    <td><strong>{admin.username}</strong>{protectedAdmin && <SeedBadge />}<small>{admin.email}</small></td>
                    <td><div className="gov-tags">{admin.roles.length ? admin.roles.map((role) => <span className="gov-tag" key={role.id}>{role.name}</span>) : <span className="gov-note">尚未指派角色</span>}</div></td>
                    <td>{new Date(admin.created_at).toLocaleString('zh-TW', { timeZone: 'UTC' })} UTC</td>
                    <td><div className="gov-actions">
                      {!hasPermission('admin:update')
                        ? <LockedActionButton className="gov-button" reason={permissionReason('admin:update', '修改管理員')}>編輯</LockedActionButton>
                        : protectedAdmin
                          ? <LockedActionButton className="gov-button" reason="系統展示帳號不可修改。">編輯</LockedActionButton>
                          : <button type="button" className="gov-button" onClick={() => setEditor(admin)}>編輯</button>}
                      {!hasPermission('admin:roles:assign')
                        ? <LockedActionButton className="gov-button" reason={permissionReason('admin:roles:assign', '指派管理員角色')}>指派角色</LockedActionButton>
                        : protectedAdmin
                          ? <LockedActionButton className="gov-button" reason="系統展示帳號不可變更角色。">指派角色</LockedActionButton>
                          : isSelf
                            ? <LockedActionButton className="gov-button" reason="不能變更自己的角色。">指派角色</LockedActionButton>
                            : <button type="button" className="gov-button" onClick={() => setAssigning(admin)}>指派角色</button>}
                      {!hasPermission('admin:delete')
                        ? <LockedActionButton className="gov-danger" reason={permissionReason('admin:delete', '刪除管理員')}>刪除</LockedActionButton>
                        : protectedAdmin
                          ? <LockedActionButton className="gov-danger" reason="系統展示帳號不可刪除。">刪除</LockedActionButton>
                          : isSelf
                            ? <LockedActionButton className="gov-danger" reason="不能刪除自己目前登入的帳號。">刪除</LockedActionButton>
                            : <button type="button" className="gov-danger" onClick={() => setDeleting(admin)}>刪除</button>}
                    </div></td>
                  </tr>
                )
              })}</tbody>
            </table></div>
          ) : <div className="gov-empty"><strong>尚無管理員</strong></div>}
      </section>
      {editor !== undefined && <AdminEditor admin={editor} onClose={() => setEditor(undefined)} onSaved={() => void afterChange(editor ? '管理員已更新。' : '管理員已建立。')} />}
      {assigning && <RoleAssignmentDialog admin={assigning} roles={roles} onClose={() => setAssigning(null)} onSaved={() => void afterChange('角色指派已更新；該管理員下一次請求即套用新權限。')} />}
      {deleting && <DeleteDialog title="刪除管理員" text={`確定刪除 ${deleting.username}？此操作會寫入稽核紀錄。`} onClose={() => setDeleting(null)} onConfirm={async () => {
        await apiRequest<void>(`/admin-users/${deleting.id}`, { method: 'DELETE' })
        await afterChange('管理員已刪除。')
      }} />}
    </div>
  )
}

function AdminEditor({ admin, onClose, onSaved }: { admin: AdminWithRoles | null; onClose: () => void; onSaved: () => void }) {
  const [username, setUsername] = useState(admin?.username ?? '')
  const [email, setEmail] = useState(admin?.email ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const valid = username.trim() && email.trim() && (admin ? (!password || password.length >= 12) : password.length >= 12)
  return (
    <Dialog title={admin ? '編輯管理員' : '新增管理員'} onClose={onClose}>
      <form onSubmit={async (event) => {
        event.preventDefault()
        if (!valid || busy) return
        setBusy(true); setError('')
        try {
          if (admin) {
            await apiRequest(`/admin-users/${admin.id}`, {
              method: 'PUT',
              body: { username: username.trim(), email: email.trim(), ...(password ? { password } : {}) },
            })
          } else {
            await apiRequest('/admin-users', {
              method: 'POST',
              body: { username: username.trim(), email: email.trim(), password },
            })
          }
          onSaved()
        } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
      }}>
        <label>帳號<input required maxLength={100} value={username} onChange={(event) => setUsername(event.target.value)} /></label>
        <label>電子郵件<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label>{admin ? '新密碼（留空不變更）' : '密碼'}<input type="password" required={!admin} minLength={12} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" /></label>
        <p>密碼至少 12 字元。請勿使用真實密碼；共用展示資料會定期重置。</p>
        {error && <p className="gov-error" role="alert">{error}</p>}
        <div className="gov-dialog-actions"><button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button><button type="submit" className="gov-primary" disabled={!valid || busy}>{busy ? '儲存中…' : '儲存'}</button></div>
      </form>
    </Dialog>
  )
}

function RoleAssignmentDialog({ admin, roles, onClose, onSaved }: { admin: AdminWithRoles; roles: Role[]; onClose: () => void; onSaved: () => void }) {
  const initial = useMemo(() => new Set(admin.roles.map((role) => role.id)), [admin.roles])
  const [selected, setSelected] = useState<Set<string>>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog title={`指派角色：${admin.username}`} onClose={onClose}>
      <p>選擇要指派的角色。Super Admin 與 Demo Showcase 受後端保護，不能透過介面指派。</p>
      <div className="gov-check-list">
        {roles.map((role) => {
          const blocked = role.name === 'Super Admin' || role.name === 'Demo Showcase'
          return (
            <label className="gov-check" key={role.id}>
              <input type="checkbox" disabled={blocked || busy} checked={selected.has(role.id)} onChange={(event) => setSelected((previous) => {
                const next = new Set(previous)
                if (event.target.checked) next.add(role.id); else next.delete(role.id)
                return next
              })} />
              <span><strong>{role.name}{role.is_system && <span className="system-badge">系統</span>}</strong><small>{blocked ? '不可透過 API 指派' : `${role.permissions.length} 個 Permission`}</small></span>
            </label>
          )
        })}
      </div>
      {error && <p className="gov-error" role="alert">{error}</p>}
      <div className="gov-dialog-actions">
        <button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button>
        <button type="button" className="gov-primary" disabled={busy} onClick={async () => {
          setBusy(true); setError('')
          try {
            for (const role of roles) {
              if (selected.has(role.id) && !initial.has(role.id)) {
                await apiRequest(`/admin-users/${admin.id}/roles/${role.id}`, { method: 'POST' })
              }
              if (!selected.has(role.id) && initial.has(role.id)) {
                await apiRequest(`/admin-users/${admin.id}/roles/${role.id}`, { method: 'DELETE' })
              }
            }
            onSaved()
          } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
        }}>{busy ? '儲存中…' : '儲存角色指派'}</button>
      </div>
    </Dialog>
  )
}

export function RolesPage() {
  const { admin: currentAdmin, hasPermission } = useAuth()
  const [roles, setRoles] = useState<Role[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<Role | null | undefined>(undefined)
  const [permissionRole, setPermissionRole] = useState<Role | null>(null)
  const [viewingRole, setViewingRole] = useState<Role | null>(null)
  const [expandedRoleIds, setExpandedRoleIds] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState<Role | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const [roleList, permissionList] = await Promise.all([
        apiRequest<Role[]>('/roles'),
        hasPermission('permission:read') ? apiRequest<Permission[]>('/permissions') : Promise.resolve([]),
      ])
      setRoles(roleList); setPermissions(permissionList)
    } catch (requestError) { setError(errorMessage(requestError)) } finally { setLoading(false) }
  }, [hasPermission])

  useEffect(() => { void load() }, [load])

  async function afterChange(message: string) {
    setNotice(message); setEditor(undefined); setPermissionRole(null); setViewingRole(null); setDeleting(null); await load()
  }

  return (
    <div className="gov-page">
      <div className="gov-heading">
        <div>
          <div className="eyebrow">管理治理 / RBAC</div>
          <h1>角色與 Permission</h1>
          <p>建立自訂角色、編輯 Permission，再到管理員頁指派給新建帳號。系統角色不可修改或刪除；也不能修改自己所屬自訂角色的 Permission。</p>
        </div>
        {hasPermission('role:create')
          ? <button type="button" className="gov-primary" onClick={() => setEditor(null)}>新增角色</button>
          : <LockedActionButton className="gov-primary" reason={permissionReason('role:create', '新增角色')}>新增角色</LockedActionButton>}
      </div>
      {notice && <p className="gov-success" role="status">{notice}</p>}
      <section className="gov-panel">
        <div className="gov-toolbar"><h2><ShieldCheck size={18} /> 角色列表</h2><span className="gov-note">{loading ? '載入中…' : `共 ${roles.length} 個角色 · ${permissions.length} 個 Permission`}</span></div>
        {error ? <div className="gov-empty" role="alert"><strong>無法載入角色</strong><span>{error}</span></div>
          : loading && !roles.length ? <div className="gov-empty"><strong>載入角色中…</strong></div>
          : (
            <div className="gov-table-wrap"><table className="gov-table">
              <thead><tr><th>角色</th><th>Permission</th><th>操作</th></tr></thead>
              <tbody>{roles.map((role) => {
                const ownRole = currentAdmin?.roles?.includes(role.name) ?? false
                const expanded = expandedRoleIds.has(role.id)
                const visiblePermissions = expanded ? role.permissions : role.permissions.slice(0, 8)
                return (
                  <tr key={role.id}>
                    <td><strong>{role.name}</strong>{role.is_system && <span className="system-badge">系統角色</span>}<small>{role.description ?? '—'}</small></td>
                    <td><div className="gov-tags">{visiblePermissions.map((permission) => <span className="gov-tag" key={permission.id}>{permission.code}</span>)}{role.permissions.length > 8 && <button type="button" className="gov-tag gov-tag-button" aria-expanded={expanded} aria-label={expanded ? `收合 ${role.name} 的 Permission` : `展開 ${role.name} 其餘 ${role.permissions.length - 8} 個 Permission`} onClick={() => setExpandedRoleIds((previous) => { const next = new Set(previous); if (next.has(role.id)) next.delete(role.id); else next.add(role.id); return next })}>{expanded ? '收合' : `+${role.permissions.length - 8} 展開`}</button>}{!role.permissions.length && <span className="gov-note">無 Permission</span>}</div></td>
                    <td><div className="gov-actions">
                      {!hasPermission('role:update')
                        ? <LockedActionButton className="gov-button" reason={permissionReason('role:update', '修改角色')}>編輯</LockedActionButton>
                        : role.is_system
                          ? <LockedActionButton className="gov-button" reason="系統角色不可修改。請先新增自訂角色再測試。">編輯</LockedActionButton>
                          : <button type="button" className="gov-button" onClick={() => setEditor(role)}>編輯</button>}
                      {role.is_system
                        ? !hasPermission('permission:read')
                          ? <LockedActionButton className="gov-button" reason={permissionReason('permission:read', '查看 Permission 清單')}>Permission</LockedActionButton>
                          : <button type="button" className="gov-button" onClick={() => setViewingRole(role)}><Eye size={14} /> Permission</button>
                        : !hasPermission('role:update')
                          ? <LockedActionButton className="gov-button" reason={permissionReason('role:update', '修改角色 Permission')}>Permission</LockedActionButton>
                          : !hasPermission('permission:read')
                            ? <LockedActionButton className="gov-button" reason={permissionReason('permission:read', '查看 Permission 清單')}>Permission</LockedActionButton>
                            : ownRole
                              ? <LockedActionButton className="gov-button" reason="不能修改自己所屬角色的 Permission。">Permission</LockedActionButton>
                              : <button type="button" className="gov-button" onClick={() => setPermissionRole(role)}><KeyRound size={14} /> Permission</button>}
                      {!hasPermission('role:delete')
                        ? <LockedActionButton className="gov-danger" reason={permissionReason('role:delete', '刪除角色')}>刪除</LockedActionButton>
                        : role.is_system
                          ? <LockedActionButton className="gov-danger" reason="系統角色不可刪除。">刪除</LockedActionButton>
                          : <button type="button" className="gov-danger" onClick={() => setDeleting(role)}>刪除</button>}
                    </div></td>
                  </tr>
                )
              })}</tbody>
            </table></div>
          )}
      </section>
      {editor !== undefined && <RoleEditor role={editor} onClose={() => setEditor(undefined)} onSaved={() => void afterChange(editor ? '角色已更新。' : '角色已建立。')} />}
      {permissionRole && <PermissionEditor role={permissionRole} permissions={permissions} onClose={() => setPermissionRole(null)} onSaved={() => void afterChange('角色 Permission 已更新。')} />}
      {viewingRole && <PermissionViewer role={viewingRole} onClose={() => setViewingRole(null)} />}
      {deleting && <DeleteDialog title="刪除角色" text={`確定刪除 ${deleting.name}？若仍指派給管理員，後端會拒絕刪除。`} onClose={() => setDeleting(null)} onConfirm={async () => {
        await apiRequest<void>(`/roles/${deleting.id}`, { method: 'DELETE' })
        await afterChange('角色已刪除。')
      }} />}
    </div>
  )
}

function RoleEditor({ role, onClose, onSaved }: { role: Role | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(role?.name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog title={role ? '編輯角色' : '新增角色'} onClose={onClose}>
      <form onSubmit={async (event) => {
        event.preventDefault(); if (!name.trim() || busy) return
        setBusy(true); setError('')
        try {
          await apiRequest(role ? `/roles/${role.id}` : '/roles', {
            method: role ? 'PUT' : 'POST',
            body: { name: name.trim(), description: description.trim() || null },
          })
          onSaved()
        } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
      }}>
        <label>角色名稱<input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>說明<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
        {error && <p className="gov-error" role="alert">{error}</p>}
        <div className="gov-dialog-actions"><button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button><button type="submit" className="gov-primary" disabled={!name.trim() || busy}>{busy ? '儲存中…' : '儲存'}</button></div>
      </form>
    </Dialog>
  )
}

function groupPermissions(permissions: Permission[]) {
  const grouped = new Map<string, Permission[]>()
  for (const permission of permissions) {
    const group = permission.code.split(':')[0]
    grouped.set(group, [...(grouped.get(group) ?? []), permission])
  }
  return [...grouped.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([group, items]) => [group, [...items].sort((a, b) => a.code.localeCompare(b.code))] as const)
}

function PermissionViewer({ role, onClose }: { role: Role; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const visiblePermissions = useMemo(
    () => role.permissions.filter((permission) => matchesPermissionSearch(permission, query)),
    [query, role.permissions],
  )
  const groups = useMemo(() => groupPermissions(visiblePermissions), [visiblePermissions])
  return (
    <Dialog
      title={`查看 Permission：${role.name}`}
      onClose={onClose}
      footer={<button type="button" className="gov-button" onClick={onClose}>關閉</button>}
    >
      <p>此角色共有 {role.permissions.length} 個 Permission。系統角色僅供查看，不可修改；若要測試權限調整，請先新增自訂角色。</p>
      <PermissionSearch query={query} total={role.permissions.length} visible={visiblePermissions.length} onChange={setQuery} />
      {groups.length ? groups.map(([group, items]) => (
        <section className="gov-permission-group" key={group}>
          <h3>{permissionGroupLabel(group)}</h3>
          <div className="gov-permission-readonly-list">
            {items.map((permission) => (
              <div className="gov-permission-readonly" key={permission.id}>
                <strong>{permission.code}</strong>
                <small>{permissionDescription(permission)}</small>
              </div>
            ))}
          </div>
        </section>
      )) : <p>{role.permissions.length ? '沒有符合搜尋條件的 Permission。' : '此角色沒有 Permission。'}</p>}
    </Dialog>
  )
}

function PermissionEditor({ role, permissions, onClose, onSaved }: { role: Role; permissions: Permission[]; onClose: () => void; onSaved: () => void }) {
  const [selected, setSelected] = useState<Set<string>>(new Set(role.permissions.map((permission) => permission.id)))
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const visiblePermissions = useMemo(
    () => permissions.filter((permission) => matchesPermissionSearch(permission, query)),
    [permissions, query],
  )
  const groups = useMemo(() => groupPermissions(visiblePermissions), [visiblePermissions])
  return (
    <Dialog
      title={`編輯 Permission：${role.name}`}
      onClose={onClose}
      closeDisabled={busy}
      footer={(
        <>
          <button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button>
          <button type="button" className="gov-primary" disabled={busy} onClick={async () => {
            setBusy(true); setError('')
            try {
              await apiRequest(`/roles/${role.id}/permissions`, {
                method: 'PUT',
                body: { permission_ids: [...selected] },
              })
              onSaved()
            } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
          }}>{busy ? '儲存中…' : '儲存 Permission'}</button>
        </>
      )}
    >
      <p>已選 {selected.size} / {permissions.length} 個 Permission。儲存後，擁有此角色的管理員下一次請求即套用。</p>
      <PermissionSearch query={query} total={permissions.length} visible={visiblePermissions.length} onChange={setQuery} />
      {groups.length ? groups.map(([group, items]) => (
        <section className="gov-permission-group" key={group}>
          <h3>{permissionGroupLabel(group)}</h3>
          <div className="gov-check-list">
            {items.map((permission) => (
              <label className="gov-check" key={permission.id}>
                <input type="checkbox" disabled={busy} checked={selected.has(permission.id)} onChange={(event) => setSelected((previous) => {
                  const next = new Set(previous)
                  if (event.target.checked) next.add(permission.id); else next.delete(permission.id)
                  return next
                })} />
                <span><strong>{permission.code}</strong><small>{permissionDescription(permission)}</small></span>
              </label>
            ))}
          </div>
        </section>
      )) : <p>沒有符合搜尋條件的 Permission。</p>}
      {error && <p className="gov-error" role="alert">{error}</p>}
    </Dialog>
  )
}

function DeleteDialog({ title, text, onClose, onConfirm }: { title: string; text: string; onClose: () => void; onConfirm: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog title={title} onClose={onClose}>
      <p>{text}</p>
      {error && <p className="gov-error" role="alert">{error}</p>}
      <div className="gov-dialog-actions">
        <button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button>
        <button type="button" className="gov-danger" disabled={busy} onClick={async () => {
          setBusy(true); setError('')
          try { await onConfirm() } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
        }}>{busy ? '刪除中…' : '確認刪除'}</button>
      </div>
    </Dialog>
  )
}

export function ForbiddenPage({ permission }: { permission: string }) {
  return (
    <div className="gov-page">
      <section className="gov-panel">
        <div className="gov-empty" role="alert">
          <UserCog size={28} />
          <strong>權限不足</strong>
          <span>目前帳號缺少 <code>{permission}</code>，因此不能使用此頁面。登入狀態仍保留；可返回總覽，或登出後改用 Showcase 一鍵登入。</span>
        </div>
      </section>
    </div>
  )
}
