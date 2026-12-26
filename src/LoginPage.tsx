import { useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Gamepad2, Info, LogIn } from 'lucide-react'
import { ApiError, errorMessage } from './api'
import { useAuth } from './auth'
import './login.css'

type LoginLocationState = {
  from?: string
  sessionExpired?: boolean
}

export default function LoginPage() {
  const { admin, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LoginLocationState | null
  const usernameRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const [visible, setVisible] = useState(false)
  const [submitting, setSubmitting] = useState(false)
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

  return (
    <main className="login-page">
      <div className="login-wrap">
        <Link to="/" className="login-back"><ArrowLeft size={17} /> 返回展示首頁</Link>
        <div className="login-card">
          <div className="login-brand"><span><Gamepad2 size={25} /></span><div><strong>遊戲營運</strong><small>管理控制台</small></div></div>
          <div className="login-heading"><div className="login-kicker">管理工作區</div><h1>登入控制台</h1><p>輸入管理員帳號與密碼以使用營運工作區。</p></div>
          <form className="login-form" onSubmit={handleSubmit} onChange={() => setNotice('')}>
            <label htmlFor="login-username">帳號</label>
            <input id="login-username" name="username" ref={usernameRef} autoComplete="username" placeholder="請輸入管理員帳號" maxLength={100} required disabled={submitting} />
            <label htmlFor="login-password">密碼</label>
            <div className="login-password">
              <input id="login-password" name="password" ref={passwordRef} type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="請輸入密碼" maxLength={128} required disabled={submitting} />
              <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? '隱藏密碼' : '顯示密碼'} aria-pressed={visible} disabled={submitting}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
            </div>
            <button type="submit" className="login-submit" disabled={submitting}><LogIn size={18} /> {submitting ? '登入中…' : '登入'}</button>
            {notice && <p className="login-feedback" role="alert">{notice}</p>}
          </form>
          <div className="login-info"><Info size={18} /><p><strong>展示環境</strong><br />請使用展示管理員帳號登入。登入狀態只保留在目前頁面，重新整理後需重新登入。</p></div>
        </div>
      </div>
    </main>
  )
}
