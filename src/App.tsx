import { HelpDialog, NotFoundPage } from './PageQuality'
import { CatalogPage, AuditPage } from './CatalogAudit'
import { AssetLookup } from './AssetsPreview'
import { apiRequest, errorMessage, withQuery } from './api'
import type { AuditLog, PageResponse, Player } from './api'
import { AuthProvider, useAuth } from './auth'
import LoginPage from './LoginPage'
import { useEffect, useRef, useState } from 'react'
import WelcomePage from './WelcomePage'
import { PlayerDetailPage, PlayerListPage } from './PlayersPage'
import { AdminUsersPage, ForbiddenPage, RolesPage } from './GovernancePage'
import { DocumentsPage } from './DocumentsPage'
import { LockedActionButton, UNAVAILABLE_ACTION_EVENT } from './LockedAction'
import { guideStepLockedReason, resolveGuideSteps } from './guideSteps'
import { useModalScrollLock } from './modalScrollLock'
import './governance.css'
import type { ReactNode } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  BadgeCheck,
  CircleDollarSign,
  FileText,
  Gamepad2,
  LayoutDashboard,
  Menu,
  Package,
  LogOut,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react'

const navigation = [
  { label: '營運總覽', path: '/overview', icon: LayoutDashboard, group: '主要功能', permission: 'player:read' },
  { label: '玩家管理', path: '/players', icon: Users, group: '主要功能', permission: 'player:read' },
  { label: '玩家背包', path: '/inventory', icon: Package, group: '主要功能', permission: 'inventory:read' },
  { label: '玩家貨幣', path: '/currencies', icon: CircleDollarSign, group: '主要功能', permission: 'player_currency:read' },
  { label: '遊戲目錄', path: '/catalog', icon: Gamepad2, group: '遊戲資料', permission: 'item:read' },
  { label: '營運筆記', path: '/documents', icon: FileText, group: '遊戲資料', permission: 'document:read' },
  { label: '管理員管理', path: '/admin-users', icon: UserCog, group: '管理治理', permission: 'admin:read' },
  { label: '角色與 Permission', path: '/roles', icon: ShieldCheck, group: '管理治理', permission: 'role:read' },
  { label: '稽核紀錄', path: '/audit-logs', icon: Activity, group: '管理治理', permission: 'audit_log:read' },
]

const pageCopy: Record<string, { eyebrow: string; title: string; description: string }> = {
  '/overview': {
    eyebrow: '總覽',
    title: '營運總覽',
    description: '從玩家資產、目錄、權限到稽核紀錄，快速掌握後台狀態。',
  },
  '/players': {
    eyebrow: '玩家與資產',
    title: '玩家管理',
    description: '搜尋玩家並檢視帳號狀態與遊戲資產。',
  },
  '/inventory': {
    eyebrow: '玩家與資產',
    title: '玩家背包查詢',
    description: '檢視玩家道具堆疊；資產操作會保留在玩家資料脈絡中。',
  },
  '/currencies': {
    eyebrow: '玩家與資產',
    title: '玩家貨幣查詢',
    description: '檢視玩家貨幣餘額，並前往玩家資料執行相關操作。',
  },
  '/catalog': {
    eyebrow: '遊戲資料',
    title: '遊戲目錄',
    description: '瀏覽展示環境中的道具與貨幣定義。',
  },
  '/documents': {
    eyebrow: '遊戲資料',
    title: '營運筆記',
    description: '記錄活動、維護與客服處理等營運事項。',
  },
  '/admin-users': {
    eyebrow: '管理治理',
    title: '管理員管理',
    description: '建立管理員並指派角色。',
  },
  '/roles': {
    eyebrow: '管理治理',
    title: '角色與 Permission',
    description: '建立自訂角色並編輯權限。',
  },
  '/audit-logs': {
    eyebrow: '管理治理',
    title: '稽核紀錄',
    description: '追蹤玩家資料與遊戲資產的重要異動。',
  },
}

function AppShell() {
  const { admin, logout, hasPermission } = useAuth()
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  useModalScrollLock(mobileNavOpen)
  const [helpOpen, setHelpOpen] = useState(false)
  const [unavailableReason, setUnavailableReason] = useState('')
  const menuButton = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  useEffect(() => {
    let timer: number | undefined
    function onUnavailable(event: Event) {
      const reason = (event as CustomEvent<string>).detail
      setUnavailableReason(reason)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setUnavailableReason(''), 5000)
    }
    window.addEventListener(UNAVAILABLE_ACTION_EVENT, onUnavailable)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(UNAVAILABLE_ACTION_EVENT, onUnavailable)
    }
  }, [])
  useEffect(() => {
    if (!mobileNavOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setMobileNavOpen(false); menuButton.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileNavOpen])
  if (location.pathname === '/login') return <LoginPage />
  if (location.pathname === '/') return <WelcomePage />
  if (!admin) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />

  const currentPage = location.pathname.startsWith('/players/') ? { title: '玩家詳情' } : pageCopy[location.pathname] ?? pageCopy['/overview']
  const handleLogout = () => { logout(); navigate('/login', { replace: true }) }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">跳至主要內容</a>
      {mobileNavOpen && <button className="mobile-scrim" onClick={() => setMobileNavOpen(false)} aria-label="關閉導覽" />}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Gamepad2 size={20} strokeWidth={2.2} /></div>
          <div>
            <div className="brand-name">遊戲<span>營運後台</span></div>
            <div className="brand-caption">玩家資產與權限管理</div>
          </div>
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="關閉選單"><X size={18} /></button>
        </div>

        <div className="workspace-environment" aria-label="展示環境，共用合成資料">
          <div className="workspace-icon" aria-hidden="true">遊</div>
          <div className="workspace-copy"><strong>展示環境</strong><span>共用合成資料</span></div>
          <span className="workspace-environment-badge"><span className="workspace-environment-dot" aria-hidden="true" />展示中</span>
        </div>

        <nav className="primary-nav" aria-label="主要導覽">
          {['主要功能', '遊戲資料', '管理治理'].map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-section-label">{group}</div>
              {navigation.filter((item) => item.group === group && hasPermission(item.permission)).map(({ label, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  onClick={() => setMobileNavOpen(false)}
                  className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
                >
                  <Icon size={17} strokeWidth={1.9} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status"><span className="status-pulse" /><span>API 連線</span><strong>已登入</strong></div>
          <div className="sidebar-profile">
            <div className="avatar avatar-purple">{admin.username.slice(0, 2)}</div>
            <div className="profile-copy"><strong>{admin.username}</strong><span>{admin.roles?.join('、') || admin.email}</span></div>
            <button type="button" className="icon-button" aria-label="登出" title="登出" onClick={handleLogout}><LogOut size={17} /></button>

          </div>
        </div>
      </aside>

      <main className="main-shell" id="main-content" tabIndex={-1}>
        <header className="topbar">
          <button ref={menuButton} aria-expanded={mobileNavOpen} className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="開啟導覽"><Menu size={20} /></button>
          <div className="breadcrumbs"><span>總覽</span><span className="crumb-separator">/</span><strong>{currentPage.title}</strong></div>
          <div className="topbar-right">
            <div className="environment-pill"><span /> 展示環境</div>
            <button className="help-button" onClick={() => setHelpOpen(true)}><span className="help-mark">?</span> 使用說明</button>
            <div className="avatar avatar-purple topbar-avatar" aria-hidden="true">{admin.username.slice(0, 2)}</div>
            <button type="button" className="topbar-logout-button" aria-label="登出" title="登出" onClick={handleLogout}><LogOut size={15} aria-hidden="true" /><span>登出</span></button>
          </div>
        </header>

        <div className="demo-banner" role="status">
          <div className="banner-icon"><AlertTriangle size={16} /></div>
          <div className="banner-content"><strong>共用展示環境</strong><span>目前連接展示 API，操作會寫入展示資料庫，其他訪客也可能看見異動。</span></div>
          <span className="banner-badge">即時資料</span>
        </div>

        <section className="page-content">
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            {navigation.map(({ path, permission }) => <Route key={path} path={path} element={hasPermission(permission) ? <WorkspacePage path={path} /> : <ForbiddenPage permission={permission} />} />)}
            <Route path="/players/:playerId" element={hasPermission('player:read') ? <PlayerDetailPage /> : <ForbiddenPage permission="player:read" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </section>
      </main>
      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} onGoPlayers={() => { setHelpOpen(false); navigate('/players') }} />}
      {unavailableReason && <div className="unavailable-toast" role="alert"><strong>無法執行此操作</strong>{unavailableReason}</div>}
    </div>
  )
}

function WorkspacePage({ path }: { path: string }) {
  if (path === '/admin-users') return <AdminUsersPage />
  if (path === '/roles') return <RolesPage />
  if (path === '/documents') return <DocumentsPage />
  if (path === '/catalog') return <CatalogPage />
  if (path === '/audit-logs') return <AuditPage />
  if (path === '/players') return <PlayerListPage />
  if (path === '/inventory') return <AssetLookup kind="inventory" />
  if (path === '/currencies') return <AssetLookup kind="currency" />
  const page = pageCopy[path] ?? pageCopy['/overview']
  const isOverview = path === '/overview'

  return (
    <>
      <div className="page-heading-row">
        <div>
          <div className="eyebrow">{page.eyebrow}</div>
          <h1>{page.title}</h1>
          <p className="page-description">{page.description}</p>
        </div>
      </div>

      {isOverview ? <OverviewShell /> : <ComingSoonPanel title={page.title} />}
    </>
  )
}

function OverviewShell() {
  const { hasPermission } = useAuth()
  const guideSteps = resolveGuideSteps(hasPermission)
  const [counts, setCounts] = useState<{ total: number; active: number; banned: number; audit: number } | null>(null)
  const [recent, setRecent] = useState<AuditLog[]>([])
  const [overviewError, setOverviewError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const playerRequest = (status?: string) => apiRequest<PageResponse<Player>>(withQuery('/players', {
          page: 1, page_size: 1, status,
        }), { signal: controller.signal })
        const [total, active, banned, audit] = await Promise.all([
          playerRequest(),
          playerRequest('active'),
          playerRequest('banned'),
          hasPermission('audit_log:read')
            ? apiRequest<PageResponse<AuditLog>>(withQuery('/audit-logs', { page: 1, page_size: 5 }), { signal: controller.signal })
            : Promise.resolve(null),
        ])
        setCounts({ total: total.total, active: active.total, banned: banned.total, audit: audit?.total ?? 0 })
        setRecent(audit?.items ?? [])
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setOverviewError(errorMessage(error))
      }
    }
    void load()
    return () => controller.abort()
  }, [hasPermission])

  return (
    <>
      <div className="welcome-card">
        <div className="welcome-orb orb-one" /><div className="welcome-orb orb-two" />
        <div className="welcome-copy">
          <div className="welcome-kicker"><span className="kicker-line" /> 展示導覽</div>
          <h2>先從<span>玩家資產</span>開始</h2>
          <p>管理玩家帳號與遊戲資產，並追蹤每一項重要操作。</p>
          <NavLink to="/players" className="button button-light">前往玩家管理 <ArrowUpRight size={16} /></NavLink>
        </div>
        <div className="welcome-graphic" aria-hidden="true">
          <div className="graphic-ring ring-one" /><div className="graphic-ring ring-two" />
          <div className="graphic-center"><Gamepad2 size={34} /></div>
          <div className="float-chip chip-player"><Users size={14} /><span>玩家營運</span></div>
          <div className="float-chip chip-secure"><ShieldCheck size={14} /><span>權限控管</span></div>
        </div>
      </div>

      <section className="surface-card" style={{ padding: 19, marginTop: 16 }}>
        <div className="eyebrow">完整體驗導覽</div>
        <h2 style={{ margin: '6px 0' }}>四步看懂核心設計</h2>
        <p className="asset-note">{guideSteps.every((step) => step.accessible)
          ? '依序操作玩家資產、目錄、RBAC 與稽核紀錄，即可完整體驗這個後台的主要功能。這是共用合成資料環境；系統預置資料受後端保護，你建立的玩家、目錄、管理員與角色可完整 CRUD，並會在定期重置時清除。'
          : '目前帳號權限較低（例如 Viewer 只能查看玩家），鎖定的步驟點了會說明缺少哪個 Permission；登出後改用 Showcase 一鍵登入，即可完整操作四步。這是共用合成資料環境，系統預置資料受後端保護。'}</p>
        <div className="guide-grid">
          {guideSteps.map((step, index) => (
            <div className={step.accessible ? 'guide-step' : 'guide-step guide-step-locked'} key={step.path}>
              <strong>{index + 1}. {step.title}</strong>
              <span>{step.description}</span>
              {step.accessible
                ? <NavLink to={step.path}>{step.linkLabel}</NavLink>
                : <LockedActionButton className="guide-step-link" reason={guideStepLockedReason(step)}>{step.linkLabel}</LockedActionButton>}
            </div>
          ))}
        </div>
      </section>

      <div className="section-heading">
        <div><div className="eyebrow">資料概況</div><h2>營運一覽</h2></div>
        <div className="live-label"><span className="live-dot" /> API 即時資料</div>
      </div>

      <div className="metric-grid">
        <MetricCard icon={<Users size={17} />} label="玩家帳號" value={counts ? String(counts.total) : '—'} note="展示資料庫中的玩家總數" tone="violet" />
        <MetricCard icon={<BadgeCheck size={17} />} label="正常帳號" value={counts ? String(counts.active) : '—'} note="依玩家目前狀態統計" tone="green" />
        <MetricCard icon={<ShieldAlert size={17} />} label="停權帳號" value={counts ? String(counts.banned) : '—'} note="玩家帳號狀態概況" tone="orange" />
        <MetricCard icon={<Activity size={17} />} label="近期操作" value={counts ? String(counts.audit) : '—'} note={hasPermission('audit_log:read') ? '稽核紀錄總數' : '目前帳號無稽核讀取權限'} tone="blue" />
      </div>

      <div className="overview-grid">
        <section className="surface-card focus-card">
          <div className="card-heading"><div><div className="eyebrow">主要操作流程</div><h3>玩家營運管理</h3></div><div className="card-icon violet-icon"><Users size={18} /></div></div>
          <p className="card-description">先找到玩家，再查看帳號狀態、持有資產與每一筆異動紀錄。</p>
          <div className="workflow-steps">
            <WorkflowStep number="01" title="搜尋玩家" text="搜尋並篩選玩家帳號" />
            <WorkflowStep number="02" title="檢視玩家資產" text="查看背包與貨幣餘額" />
            <WorkflowStep number="03" title="執行可追蹤的異動" text="確認操作原因並檢視回執" />
          </div>
          <NavLink className="text-link" to="/players">前往玩家管理 <ArrowUpRight size={15} /></NavLink>
        </section>

        <section className="surface-card activity-card">
          <div className="card-heading"><div><div className="eyebrow">操作追蹤</div><h3>近期操作</h3></div><div className="card-icon blue-icon"><Activity size={18} /></div></div>
          {overviewError ? <div className="activity-empty" role="alert">
            <div className="empty-icon"><ArrowDownToLine size={18} /></div>
            <strong>無法載入總覽資料</strong>
            <span>{overviewError}</span>
          </div> : recent.length ? <div className="activity-list">
            {recent.map((entry) => <div className="activity-row" key={entry.id}>
              <strong>{entry.action}</strong>
              <span>{new Date(entry.created_at).toLocaleString('zh-TW', { timeZone: 'UTC' })} UTC · {entry.status === 'success' ? '成功' : '失敗'}</span>
            </div>)}
          </div> : <div className="activity-empty">
            <div className="empty-icon"><ArrowDownToLine size={18} /></div>
            <strong>{hasPermission('audit_log:read') ? '尚無近期操作' : '無稽核讀取權限'}</strong>
            <span>{hasPermission('audit_log:read') ? '新的稽核事件會顯示在這裡。' : '目前帳號無法查看稽核紀錄。'}</span>
          </div>}
          {hasPermission('audit_log:read')
            ? <NavLink className="text-link" to="/audit-logs">查看稽核紀錄 <ArrowUpRight size={15} /></NavLink>
            : <LockedActionButton className="text-link guide-step-link" reason={guideStepLockedReason(resolveGuideSteps(hasPermission)[3])}>查看稽核紀錄</LockedActionButton>}
        </section>
      </div>

      <div className="bottom-grid">
        <div className="surface-card capability-card">
          <div className="eyebrow">為安全營運而設計</div>
          <div className="capability-list">
            <Capability icon={<ShieldCheck size={16} />} title="角色權限控管" text="依登入管理員的權限決定可執行的操作。" />
            <Capability icon={<CircleDollarSign size={16} />} title="資產異動可追蹤" text="每次發放、扣除或調整都有原因與操作回執。" />
            <Capability icon={<Activity size={16} />} title="內建操作稽核" text="重要異動會留下紀錄供日後查閱。" />
          </div>
        </div>
        <div className="demo-note-card"><div className="note-mark">i</div><div><strong>所有訪客共用此展示環境</strong><p>此環境使用合成遊戲資料。您的異動會對其他訪客可見，資料也可能定期重置。</p></div></div>
      </div>

      <footer className="page-footer"><span>遊戲營運後台</span><span>展示環境 · API 已串接</span></footer>
    </>
  )
}

function MetricCard({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <div className="surface-card metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></div>
}

function WorkflowStep({ number, title, text }: { number: string; title: string; text: string }) {
  return <div className="workflow-step"><span className="step-number">{number}</span><div><strong>{title}</strong><span>{text}</span></div></div>
}

function Capability({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return <div className="capability"><div className="capability-icon">{icon}</div><div><strong>{title}</strong><span>{text}</span></div></div>
}

function ComingSoonPanel({ title }: { title: string }) {
  return (
    <div className="surface-card coming-soon">
      <div className="coming-icon"><Search size={22} /></div>
      <div className="eyebrow">功能規劃</div>
      <h2>「{title}」即將開發</h2>
      <p>此頁面尚未提供。</p>
      
    </div>
  )
}

function App() {
  return <AuthProvider><AppShell /></AuthProvider>
}

export default App









