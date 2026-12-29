import { Component, useEffect, useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { useAuth } from './auth'
import { guideStepLockedReason, resolveGuideSteps } from './guideSteps'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useModalScrollLock } from './modalScrollLock'

export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <main className="quality-fallback"><h1>頁面暫時無法顯示</h1>
      <p>請重新載入頁面；重新整理後需要重新登入。</p><button className="asset-primary" onClick={() => window.location.reload()}>重新載入</button></main>
    return this.props.children
  }
}

export function NotFoundPage() {
  return <div className="quality-fallback"><div className="eyebrow">頁面不存在</div><h1>找不到此頁面</h1>
    <p>請從後台導覽選擇其他頁面。</p><Link className="asset-primary" to="/overview">返回營運總覽</Link></div>
}

export function HelpDialog({ onClose, onGoPlayers }: { onClose: () => void; onGoPlayers: () => void }) {
  const { hasPermission } = useAuth()
  const helpSteps = resolveGuideSteps(hasPermission)
  const [lockedReason, setLockedReason] = useState('')
  const ref = useRef<HTMLDialogElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  useModalScrollLock()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    closeButtonRef.current?.focus()
    return () => dialog?.close()
  }, [])
  return <dialog
    ref={ref}
    className="asset-dialog quality-help"
    aria-labelledby="help-title"
    aria-describedby="help-description"
    onCancel={(event) => { event.preventDefault(); onClose() }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
  >
    <div className="quality-help-header">
      <div>
        <div className="eyebrow">操作導覽</div>
        <h2 id="help-title">建議體驗流程</h2>
        <p id="help-description">{helpSteps.every((step) => step.accessible) ? '照這四步操作，就能看見資產異動、目錄維護、RBAC 與稽核如何串在一起。' : '目前帳號權限較低，鎖定的步驟點了會說明缺少哪個 Permission；改用 Showcase 登入可完整操作四步。'}</p>
      </div>
      <button ref={closeButtonRef} className="icon-button quality-help-close" type="button" aria-label="關閉使用說明" title="關閉" onClick={onClose}>×</button>
    </div>
    <div className="quality-help-body">
      <ol className="quality-help-steps">
        {helpSteps.map((step, index) => <li key={step.title} className={step.accessible ? undefined : 'quality-help-step-locked'}>
          <span className="quality-help-step-number" aria-hidden="true">{index + 1}</span>
          <div>
            <strong>{step.title}</strong>
            <p>{step.description}</p>
            {!step.accessible && <button type="button" className="quality-help-locked-button" aria-disabled="true" title={guideStepLockedReason(step)} onClick={() => setLockedReason(guideStepLockedReason(step))}>
              <Lock size={13} aria-hidden="true" /> 缺少 {step.permission}
            </button>}
          </div>
        </li>)}
      </ol>
      {lockedReason && <p className="quality-help-locked-reason" role="alert">{lockedReason}</p>}
      <div className="quality-help-notes">
        <section aria-labelledby="help-account-title">
          <h3 id="help-account-title">Showcase／Viewer</h3>
          <p>Showcase 可完整操作；Viewer 只能查看。點鎖定按鈕會說明缺少哪個 Permission。</p>
        </section>
        <section aria-labelledby="help-environment-title">
          <h3 id="help-environment-title">共用展示環境</h3>
          <p>系統預置資料受後端保護；自己建立的資料可完整 CRUD，並會在定期重置時清除。</p>
        </section>
      </div>
      <p className="quality-help-session">登入狀態只保留在目前頁面，重新整理後需重新登入。</p>
    </div>
    <div className="quality-help-footer">
      <button className="asset-button" type="button" onClick={onClose}>關閉</button>
      {hasPermission('player:read')
          ? <button className="asset-primary" type="button" onClick={onGoPlayers}>前往玩家管理</button>
          : <button className="asset-primary quality-help-locked-button" type="button" aria-disabled="true" title={guideStepLockedReason(helpSteps[0])} onClick={() => setLockedReason(guideStepLockedReason(helpSteps[0]))}><Lock size={13} aria-hidden="true" /> 前往玩家管理</button>}
    </div>
  </dialog>
}
