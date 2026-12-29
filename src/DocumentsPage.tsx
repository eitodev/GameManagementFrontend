import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { FileText, Search } from 'lucide-react'
import { apiRequest, errorMessage } from './api'
import type { DocumentRecord } from './api'
import { useAuth } from './auth'
import './governance.css'
import { LockedActionButton, permissionReason } from './LockedAction'
import { useModalScrollLock } from './modalScrollLock'

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className="gov-dialog" aria-label={title} onCancel={(event) => { event.preventDefault(); onClose() }}><h2>{title}</h2>{children}</dialog>
}

export function DocumentsPage() {
  const { hasPermission } = useAuth()
  const [documents, setDocuments] = useState<DocumentRecord[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<DocumentRecord | null | undefined>(undefined)
  const [deleting, setDeleting] = useState<DocumentRecord | null>(null)
  const [detail, setDetail] = useState<DocumentRecord | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setDocuments(await apiRequest<DocumentRecord[]>('/documents')) }
    catch (requestError) { setError(errorMessage(requestError)) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { void load() }, [load])
  const filtered = documents.filter((document) => {
    const keyword = query.trim().toLocaleLowerCase()
    return !keyword || document.title.toLocaleLowerCase().includes(keyword) || document.content.toLocaleLowerCase().includes(keyword)
  })

  async function afterChange(message: string) {
    setNotice(message); setEditor(undefined); setDeleting(null); await load()
  }

  return (
    <div className="gov-page">
      <div className="gov-heading">
        <div>
          <div className="eyebrow">遊戲資料 / 營運筆記</div>
          <h1>營運筆記</h1>
          <p>記錄活動安排、維護事項與客服處理備忘。系統預置筆記不可修改或刪除；訪客建立的筆記會在 Demo reset 時清除。</p>
        </div>
        {hasPermission('document:create')
          ? <button type="button" className="gov-primary" onClick={() => setEditor(null)}>新增筆記</button>
          : <LockedActionButton className="gov-primary" reason={permissionReason('document:create', '新增筆記')}>新增筆記</LockedActionButton>}
      </div>
      {notice && <p className="gov-success" role="status">{notice}</p>}
      <section className="gov-panel">
        <div className="gov-toolbar"><h2><FileText size={18} /> 筆記列表</h2><span className="gov-note">{loading ? '載入中…' : `共 ${filtered.length} 筆`}</span></div>
        <label className="gov-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋標題或內容" /></label>
        {error ? <div className="gov-empty" role="alert"><strong>無法載入營運筆記</strong><span>{error}</span></div>
          : loading && !documents.length ? <div className="gov-empty"><strong>載入營運筆記中…</strong></div>
          : filtered.length ? (
            <div className="gov-table-wrap"><table className="gov-table">
              <thead><tr><th>標題</th><th>更新時間</th><th>操作</th></tr></thead>
              <tbody>{filtered.map((document) => (
                <tr key={document.id}>
                  <td><strong>{document.title}</strong>{document.is_demo_seed && <span className="seed-badge">系統預置</span>}<small>{document.content.slice(0, 100)}{document.content.length > 100 ? '…' : ''}</small></td>
                  <td>{new Date(document.updated_at).toLocaleString('zh-TW', { timeZone: 'UTC' })} UTC</td>
                  <td><div className="gov-actions">
                    <button type="button" className="gov-button" onClick={() => setDetail(document)}>查看</button>
                    {!hasPermission('document:update')
                      ? <LockedActionButton className="gov-button" reason={permissionReason('document:update', '修改營運筆記')}>編輯</LockedActionButton>
                      : document.is_demo_seed
                        ? <LockedActionButton className="gov-button" reason="系統預置筆記不可修改。請先新增自己的筆記再測試。">編輯</LockedActionButton>
                        : <button type="button" className="gov-button" onClick={() => setEditor(document)}>編輯</button>}
                    {!hasPermission('document:delete')
                      ? <LockedActionButton className="gov-danger" reason={permissionReason('document:delete', '刪除營運筆記')}>刪除</LockedActionButton>
                      : document.is_demo_seed
                        ? <LockedActionButton className="gov-danger" reason="系統預置筆記不可刪除。請先新增自己的筆記再測試。">刪除</LockedActionButton>
                        : <button type="button" className="gov-danger" onClick={() => setDeleting(document)}>刪除</button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <div className="gov-empty"><strong>尚無營運筆記</strong><span>可新增一則營運筆記，或調整搜尋條件。</span></div>}
      </section>
      {editor !== undefined && <DocumentEditor document={editor} onClose={() => setEditor(undefined)} onSaved={() => void afterChange(editor ? '營運筆記已更新。' : '營運筆記已建立。')} />}
      {detail && <Dialog title={detail.title} onClose={() => setDetail(null)}><p style={{ whiteSpace: 'pre-wrap' }}>{detail.content}</p><div className="gov-dialog-actions"><button type="button" className="gov-button" onClick={() => setDetail(null)}>關閉</button></div></Dialog>}
      {deleting && <DeleteDocumentDialog document={deleting} onClose={() => setDeleting(null)} onDeleted={() => void afterChange('營運筆記已刪除。')} />}
    </div>
  )
}

function DocumentEditor({ document, onClose, onSaved }: { document: DocumentRecord | null; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(document?.title ?? '')
  const [content, setContent] = useState(document?.content ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog title={document ? '編輯營運筆記' : '新增筆記'} onClose={onClose}>
      <form onSubmit={async (event) => {
        event.preventDefault(); if (!title.trim() || !content.trim() || busy) return
        setBusy(true); setError('')
        try {
          await apiRequest(document ? `/documents/${document.id}` : '/documents', {
            method: document ? 'PATCH' : 'POST',
            body: { title: title.trim(), content: content.trim() },
          })
          onSaved()
        } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
      }}>
        <label>標題<input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label>內容<textarea required value={content} onChange={(event) => setContent(event.target.value)} /></label>
        {error && <p className="gov-error" role="alert">{error}</p>}
        <div className="gov-dialog-actions"><button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button><button type="submit" className="gov-primary" disabled={!title.trim() || !content.trim() || busy}>{busy ? '儲存中…' : '儲存'}</button></div>
      </form>
    </Dialog>
  )
}

function DeleteDocumentDialog({ document, onClose, onDeleted }: { document: DocumentRecord; onClose: () => void; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <Dialog title="刪除營運筆記" onClose={onClose}>
      <p>確定刪除「{document.title}」？此操作會寫入稽核紀錄。</p>
      {error && <p className="gov-error" role="alert">{error}</p>}
      <div className="gov-dialog-actions">
        <button type="button" className="gov-button" disabled={busy} onClick={onClose}>取消</button>
        <button type="button" className="gov-danger" disabled={busy} onClick={async () => {
          setBusy(true); setError('')
          try { await apiRequest<void>(`/documents/${document.id}`, { method: 'DELETE' }); onDeleted() }
          catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
        }}>{busy ? '刪除中…' : '確認刪除'}</button>
      </div>
    </Dialog>
  )
}
