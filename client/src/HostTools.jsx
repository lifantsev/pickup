import { useEffect, useState } from 'react'
import { api, gameUrl } from './api.js'

// Host-only tools: the remove-player pop-up, and the hooks behind the Game Details page's inline
// editing (the host edits the game's fields where they're shown, so there's no edit pop-up).

export const SPORTS = ['Basketball', 'Soccer', 'Beach volleyball', 'Tennis', 'Ultimate', 'Spikeball']
export const SKILLS = ['All levels', 'Beginner', 'Intermediate', 'Advanced']

const font = "'Schibsted Grotesk', system-ui, sans-serif"
const labelStyle = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--muted)' }
const inputStyle = {
  height: 44,
  padding: '0 14px',
  borderRadius: 'var(--radius-input)',
  border: '1px solid var(--input-border)',
  background: 'var(--surface)',
  color: 'var(--ink)',
  font: `400 15px ${font}`,
}
const primaryButton = (color) => ({
  height: 44,
  padding: '0 22px',
  borderRadius: 999,
  border: 0,
  background: color,
  color: '#fff',
  font: `700 15px ${font}`,
  cursor: 'pointer',
})
const cancelButton = {
  height: 44,
  padding: '0 18px',
  borderRadius: 999,
  border: '1px solid var(--border-2)',
  background: 'var(--surface)',
  color: 'var(--ink)',
  font: `600 15px ${font}`,
  cursor: 'pointer',
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      style={{ position: 'fixed', inset: 0, zIndex: 2000, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(0,0,0,0.45)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ width: '100%', maxWidth: 460, maxHeight: '90vh', overflow: 'auto', padding: 24, borderRadius: 22, background: 'var(--surface)', boxShadow: 'var(--shadow-float)' }}
      >
        <h2 style={{ fontSize: 20, fontWeight: 400, letterSpacing: '0.02em', marginBottom: 16 }}>{title}</h2>
        {children}
      </div>
    </div>
  )
}

// Removes a player and sends them the host's message. Calls onRemoved with the new { players, waitlist } (a waiting player may have taken the spot).
// `waiting` is true when they're on the waitlist rather than in the game, which only changes the wording.
export function RemovePlayerDialog({ gameId, player, waiting = false, onClose, onRemoved }) {
  const firstName = player.name.split(' ')[0]
  const [message, setMessage] = useState(
    waiting
      ? `Hi ${firstName}, I’m taking you off the waitlist for this game. Sorry about that!`
      : `Hi ${firstName}, I need to free up your spot in this game. Sorry about that!`,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      onRemoved(await api('DELETE', `${gameUrl(gameId)}/players/${encodeURIComponent(player.id)}`, { message }))
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={waiting ? `Take ${player.name} off the waitlist?` : `Remove ${player.name}?`} onClose={onClose}>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <label style={labelStyle}>
          Message to {player.name}
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={1000}
            rows={4}
            style={{ ...inputStyle, height: 'auto', padding: 14, lineHeight: 1.5, resize: 'vertical' }}
          />
        </label>
        {error && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--error)' }}>{error}</p>}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" onClick={onClose} style={cancelButton}>Cancel</button>
          <button type="submit" disabled={busy} style={{ ...primaryButton('var(--error)'), opacity: busy ? 0.5 : 1 }}>
            {busy ? 'Removing…' : 'Remove and send message'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

// <input type="datetime-local"> wants local time as "YYYY-MM-DDTHH:mm".
export const toLocalInput = (iso) => {
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// Saves the host's edits. `save` PATCHes every changed field in one request, so the page's fields
// only reach the database when the host presses Save; `status` says how that went. It resolves to
// true when the save went through, so the caller knows whether to leave edit mode.
export function useGameEditor(game, onSaved) {
  const [status, setStatus] = useState(null) // { state: 'saving' | 'saved' | 'error', message? }

  const save = async (changes) => {
    setStatus({ state: 'saving' })
    try {
      onSaved(await api('PATCH', gameUrl(game.id), changes))
      setStatus({ state: 'saved' })
      return true
    } catch (err) {
      setStatus({ state: 'error', message: err.message })
      return false
    }
  }

  // Clears "Saved" a couple of seconds later. An error stays until the next save, or until `reset`,
  // which the page calls when the host opens or cancels the editor so a stale failure doesn't sit
  // under a form that no longer holds what it refers to.
  useEffect(() => {
    if (status?.state !== 'saved') return
    const id = setTimeout(() => setStatus(null), 2500)
    return () => clearTimeout(id)
  }, [status])

  return { save, status, reset: () => setStatus(null) }
}

// The locations the host can move the game to. Only fetched for the host; everyone else just keeps
// the game's own location, which is all the page shows.
export function useLocations(current, enabled) {
  const [locations, setLocations] = useState([current])

  useEffect(() => {
    if (!enabled) return
    let live = true
    api('GET', '/api/locations')
      .then((list) => live && list.length > 0 && setLocations(list))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [enabled])

  return locations
}
