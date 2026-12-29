import { Component, useEffect, useRef } from 'react'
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
    <p>請從控制台導覽選擇其他頁面。</p><Link className="asset-primary" to="/overview">返回營運總覽</Link></div>
}

const helpSteps = [
  { title: '建立玩家並操作資產', description: '新增玩家，進入詳情發放貨幣或道具，再查看交易歷史。' },
  { title: '建立目錄定義', description: '新增道具或貨幣，修改、停用或刪除自己建立的定義。' },
  { title: '驗證 RBAC', description: '建立自訂角色與管理員、指派 Permission，再用新帳號登入確認權限。' },
  { title: '追蹤稽核紀錄', description: '回到稽核頁，查看剛才操作的異動前後內容。' },
]

export function HelpDialog({ onClose, onGoPlayers }: { onClose: () => void; onGoPlayers: () => void }) {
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
        <p id="help-description">照這四步操作，就能看見資產異動、目錄維護、RBAC 與稽核如何串在一起。</p>
      </div>
      <button ref={closeButtonRef} className="icon-button quality-help-close" type="button" aria-label="關閉使用說明" title="關閉" onClick={onClose}>×</button>
    </div>
    <div className="quality-help-body">
      <ol className="quality-help-steps">
        {helpSteps.map((step, index) => <li key={step.title}>
          <span className="quality-help-step-number" aria-hidden="true">{index + 1}</span>
          <div><strong>{step.title}</strong><p>{step.description}</p></div>
        </li>)}
      </ol>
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
      <button className="asset-primary" type="button" onClick={onGoPlayers}>前往玩家管理</button>
    </div>
  </dialog>
}
