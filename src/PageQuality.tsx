import { Component, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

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

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} className="asset-dialog quality-help" aria-labelledby="help-title" onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="eyebrow">操作導覽</div><h2 id="help-title">使用說明</h2>
    <ol><li>從玩家管理搜尋並開啟玩家詳情。</li><li>在資產分頁查看背包及貨幣，或執行有權限的資產異動。</li>
      <li>前往稽核紀錄查看操作紀錄。</li></ol>
    <p>登入狀態只保留在目前頁面，重新整理後需重新登入；展示資料可能定期重置。</p>
    <button className="asset-button" type="button" onClick={onClose}>關閉說明</button>
  </dialog>
}
