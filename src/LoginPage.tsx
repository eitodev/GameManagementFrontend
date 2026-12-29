import { useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Eye as ViewerIcon, Gamepad2, Info, LogIn, Sparkles } from 'lucide-react'
import { ApiError, errorMessage } from './api'
import type { DemoAccount } from './api'
import { useAuth } from './auth'
import './login.css'

type LoginLocationState = {
  from?: string
  sessionExpired?: boolean
}

export default function LoginPage() {
  const { admin, login, demoLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LoginLocationState | null
  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [visible, setVisible] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [demoSubmitting, setDemoSubmitting] = useState<DemoAccount | null>(null)
  const [notice, setNotice] = useState(state?.sessionExpired ? '登入已失效，請重新登入。' : '')

  if (admin) return <Navigate to={state?.from?.startsWith('/') ? state.from : '/overview'} replace />

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const username = usernameRef.current?.value.trim() ?? ''
    const password = passwordRef.current?.value ?? ''
    if (!username || !password || submitting) return

    setSubmitting(true)
    setNotice('')
    try {
      await login(username, password)
      navigate(state?.from?.startsWith('/') ? state.from : '/overview', { replace: true })
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 401
        ? '帳號或密碼不正確。'
        : errorMessage(error))
    } finally {
      if (passwordRef.current) passwordRef.current.value = ''
      setVisible(false)
      setSubmitting(false)
    }
  }

  async function handleDemoLogin(account: DemoAccount) {
    if (submitting || demoSubmitting) return
    setDemoSubmitting(account)
    setNotice('')
    try {
      await demoLogin(account)
      navigate(state?.from?.startsWith('/') ? state.from : '/overview', { replace: true })
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 404
        ? '一鍵展示登入尚未啟用。請確認後端 Demo 環境與 Showcase／Viewer 帳號已建立，或改用一般登入。'
        : errorMessage(error))
      setDemoSubmitting(null)
    }
  }

  return (
    <main className="login-page">
      <div className="login-wrap">
        <Link to="/" className="login-back"><ArrowLeft size={17} /> 返回展示首頁</Link>
        <div className="login-card">
          <div className="login-brand"><span><Gamepad2 size={25} /></span><div><strong>遊戲營運後台</strong><small>玩家資產與權限管理</small></div></div>
          <div className="login-heading"><div className="login-kicker">完整體驗展示</div><h1>登入後台</h1><p>一鍵進入共用合成資料環境，完整操作玩家、資產、目錄與權限管理；也可以使用一般管理員帳號登入。</p></div>
          <div className="demo-login-actions">
            <button type="button" className="demo-login-primary" disabled={submitting || Boolean(demoSubmitting)} onClick={() => void handleDemoLogin('showcase')}>
              <Sparkles size={18} /> {demoSubmitting === 'showcase' ? '進入展示中…' : '一鍵完整體驗 Showcase'}
            </button>
            <button type="button" className="demo-login-secondary" disabled={submitting || Boolean(demoSubmitting)} onClick={() => void handleDemoLogin('viewer')}>
              <ViewerIcon size={18} /> {demoSubmitting === 'viewer' ? '進入 Viewer 中…' : '以 Viewer 查看低權限差異'}
            </button>
            <p>Showcase 可操作主要功能；系統預置資料受後端保護。Viewer 只有玩家讀取權限。共用資料會定期重置，請勿輸入真實個資或密碼。</p>
          </div>
          <div className="login-divider"><span>或使用一般帳號登入</span></div>
          <form className="login-form" onSubmit={handleSubmit} onChange={() => setNotice('')}>
            <label htmlFor="login-username">帳號</label>
            <input id="login-username" name="username" ref={usernameRef} autoComplete="username" placeholder="請輸入管理員帳號" maxLength={100} required disabled={submitting} />
            <label htmlFor="login-password">密碼</label>
            <div className="login-password">
              <input id="login-password" name="password" ref={passwordRef} type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="請輸入密碼" maxLength={128} required disabled={submitting} />
              <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? '隱藏密碼' : '顯示密碼'} aria-pressed={visible} disabled={submitting}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
            </div>
            <button type="submit" className="login-submit" disabled={submitting}><LogIn size={18} /> {submitting ? '登入中…' : '登入'}</button>
          </form>
          {notice && <p className="login-feedback" role="alert">{notice}</p>}
          <div className="login-info"><Info size={18} /><p><strong>展示環境</strong><br />一鍵登入不需要密碼，前端也不會保存 Demo 密碼。登入狀態只保留在目前頁面，重新整理後需重新登入。</p></div>
        </div>
      </div>
    </main>
  )
}
