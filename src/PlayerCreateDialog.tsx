import { useEffect, useRef, useState } from 'react'
import { apiRequest, errorMessage } from './api'
import type { Player } from './api'
import { useModalScrollLock } from './modalScrollLock'

export function PlayerCreateDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (player: Player) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModalScrollLock()
  const [code, setCode] = useState('')
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [level, setLevel] = useState('1')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close() }, [])
  async function submit() {
    const value = Number(level)
    if (busy || !code.trim() || !nickname.trim() || !Number.isSafeInteger(value) || value < 1 || value > 2147483647) return
    setBusy(true); setError('')
    try {
      const player = await apiRequest<Player>('/players', { method: 'POST', body: {
        player_code: code.trim(), nickname: nickname.trim(), email: email.trim() || null, level: value,
      } })
      onCreated(player)
    } catch (requestError) { setError(errorMessage(requestError)); setBusy(false) }
  }
  return <dialog ref={dialog} className="player-dialog player-editor" aria-labelledby="player-create-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}>
    <form onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <h2 id="player-create-title">新增玩家</h2>
      <label>玩家代碼<input required maxLength={100} value={code} onChange={(event) => setCode(event.target.value)} disabled={busy} /></label>
      <label>暱稱<input required maxLength={100} value={nickname} onChange={(event) => setNickname(event.target.value)} disabled={busy} /></label>
      <label>電子郵件（選填）<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} /></label>
      <label>初始等級<input type="number" min="1" max="2147483647" step="1" required value={level} onChange={(event) => setLevel(event.target.value)} disabled={busy} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="player-dialog-actions"><button type="button" className="player-button-muted" disabled={busy} onClick={onClose}>取消</button>
        <button type="submit" className="player-action-primary" disabled={busy || !code.trim() || !nickname.trim()}>{busy ? '建立中…' : '建立玩家'}</button></div>
    </form>
  </dialog>
}
