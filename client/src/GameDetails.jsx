import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FaCalendarPlus, FaDiamondTurnRight, FaLocationDot } from 'react-icons/fa6'
import { FaClock, FaRunning } from 'react-icons/fa'
import { api, deleteGame, gameUrl, joinGame, joinWaitlist, leaveGame, leaveWaitlist } from './api.js'
import { loadGoogleMaps, MAP_ID } from './loadGoogleMaps.js'
import { RemovePlayerDialog, SKILLS, SPORTS, toLocalInput, useGameEditor, useLocations } from './HostTools.jsx'
import Avatar from './Avatar.jsx'
import ParkPin from './ParkPin.jsx'
import StateBox from './StateBox.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import DateTimeField from './DateTimeField.jsx'
import NumberStepper from './NumberStepper.jsx'
import { createRoot } from 'react-dom/client'
import { sportImage } from './sports.js'

// Game detail page (design/screens/Game.dc.html).
// Loads the game from GET /api/game-details/:id and the viewer from GET /api/me.

const TZ = 'America/Los_Angeles'

const fmt = (date, opts) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...opts }).format(date)

function whenText(startsAt, durationMin, now) {
  const start = new Date(startsAt)
  const end = new Date(start.getTime() + durationMin * 60000)
  const day = { weekday: 'short', month: 'short', day: 'numeric' }
  const time = { hour: 'numeric', minute: '2-digit' }
  const isToday = fmt(start, { dateStyle: 'short' }) === fmt(now, { dateStyle: 'short' })
  const startTime = fmt(start, time)
  const endTime = fmt(end, time)
  // "6:30 PM" + "8:30 PM" -> "6:30–8:30 PM" when both are in the same half of the day
  const range =
    startTime.slice(-2) === endTime.slice(-2)
      ? `${startTime.slice(0, -3)}–${endTime}`
      : `${startTime}–${endTime}`
  return `${isToday ? 'Today, ' : ''}${fmt(start, day)} · ${range}`
}

function startsInText(startsAt, now) {
  const mins = Math.round((new Date(startsAt) - now) / 60000)
  if (mins < 0 || mins > 60) return null
  return mins <= 1 ? 'Starting now' : `Starts in ${mins} min`
}

// Opens Google Calendar with the game pre-filled as a new event.
function calendarUrl(game) {
  const start = new Date(game.startsAt)
  const end = new Date(start.getTime() + game.durationMin * 60000)
  const stamp = (d) => d.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: game.title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details: game.notes,
    location: [game.location.name, game.location.address].filter(Boolean).join(', '),
  })
  return `https://calendar.google.com/calendar/render?${params}`
}

function ago(iso, now) {
  const mins = Math.max(0, Math.round((now - new Date(iso)) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (mins < 48 * 60) return `${Math.round(mins / 60)}h ago`
  return `${Math.round(mins / 1440)}d ago`
}

// Both resolve to { players }: the roster after the change, straight from the server.
// These two resolve to { players, waitlist } too.

// Comment calls. Each resolves to the saved comment (delete resolves to null).
// Anyone can post, reply and edit their own; the host can pin; the author or the host can delete.
const postComment = (gameId, body, parentId) => api('POST', `${gameUrl(gameId)}/comments`, { body, parentId })
const updateComment = (gameId, commentId, fields) => api('PATCH', `${gameUrl(gameId)}/comments/${commentId}`, fields)
const deleteComment = (gameId, commentId) => api('DELETE', `${gameUrl(gameId)}/comments/${commentId}`)

// Pinned comments first, then oldest to newest (matches the server's order).
// Pinned threads first, then threads by their latest activity (a thread with a new reply moves to
// the bottom), so the newest message is always last. Replies stay under their comment, oldest first.
const sortComments = (list) => {
  const threadOf = (c) => c.parentId ?? c.id
  const pinned = new Set(list.filter((c) => !c.parentId && c.pinned).map((c) => c.id))
  const latest = new Map()
  for (const c of list) {
    const t = new Date(c.createdAt).getTime()
    latest.set(threadOf(c), Math.max(latest.get(threadOf(c)) ?? 0, t))
  }
  return [...list].sort(
    (a, b) =>
      pinned.has(threadOf(b)) - pinned.has(threadOf(a)) ||
      latest.get(threadOf(a)) - latest.get(threadOf(b)) ||
      new Date(a.createdAt) - new Date(b.createdAt),
  )
}

// The site's title font (as on Discover, Profile and Create Game): Integral CF, italic, uppercase.
const titleFont = { fontFamily: "'Integral CF', system-ui, sans-serif", fontStyle: 'italic', textTransform: 'uppercase' }

const card = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
}

// Keeps a player card one line tall whatever the name's length, so every card is the same size.
const oneLine = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }

// The "Get directions" / "Add to calendar" links under the map, icon first.
const cardLink = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  fontSize: 15,
  fontWeight: 700,
  color: 'var(--accent)',
  textDecoration: 'none',
}

// `control` replaces the plain value when the viewer is the host, so the field is edited where it's
// read instead of in a pop-up.
function InfoTile({ label, value, icon, control }) {
  return (
    <div style={{ ...card, display: 'flex', gap: 12, alignItems: 'center', padding: 14, borderRadius: 6 }}>
      <span
        style={{
          flex: 'none',
          width: 44,
          height: 44,
          borderRadius: 6,
          background: 'var(--fill)',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--ink)',
        }}
      >
        <span aria-hidden="true" style={{ display: 'flex', fontSize: 20 }}>{icon}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* The icon already says which tile this is; the word is kept for screen readers. */}
        <span className="visually-hidden">{label}</span>
        {control || <strong style={{ fontSize: 16, color: 'var(--ink)' }}>{value}</strong>}
      </span>
    </div>
  )
}

const pillStyle = {
  display: 'flex',
  alignItems: 'center',
  height: 36,
  padding: '0 14px',
  borderRadius: 6,
  background: 'rgba(18,19,22,0.6)',
  backdropFilter: 'blur(12px)',
  border: '1px solid rgba(255,255,255,0.2)',
  color: '#fff',
  fontSize: 14,
  fontWeight: 700,
}

function Pill({ children }) {
  return <span style={pillStyle}>{children}</span>
}

const srOnly = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }

// The hero's sport and skill pills, as a drop-down for the host. The pill keeps its look: the
// <select> itself is transparent and a caret is drawn in the padding on the right.
function PillSelect({ label, value, options, icon, onChange }) {
  return (
    <label style={{ ...pillStyle, position: 'relative', gap: 7, paddingRight: 30, cursor: 'pointer' }}>
      <span style={srOnly}>{label}</span>
      {icon}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{
          appearance: 'none',
          border: 0,
          background: 'transparent',
          outline: 'none',
          color: '#fff',
          font: "700 14px 'Schibsted Grotesk', system-ui, sans-serif",
          cursor: 'pointer',
        }}
      >
        {options.map((option) => (
          <option key={option} value={option} style={{ color: 'var(--ink)' }}>{option}</option>
        ))}
      </select>
      <span aria-hidden="true" style={{ position: 'absolute', right: 13, fontSize: 9 }}>▼</span>
    </label>
  )
}

// A textarea that is always exactly as tall as its text, so the description box never scrolls and
// never leaves empty space. It re-measures on every keystroke and when the window width changes,
// since a narrower box rewraps the text onto more lines.
function AutoTextarea({ value, style, ...props }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const el = ref.current
    const fit = () => {
      el.style.height = 'auto'
      // scrollHeight leaves out the borders, which `box-sizing: border-box` counts in the height.
      el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [value])

  return <textarea ref={ref} value={value} style={{ ...style, overflow: 'hidden', resize: 'none' }} {...props} />
}

// "Saving…", "Saved" or why the save was refused, shown under the Save button.
function SaveNote({ status }) {
  if (!status) return null
  const { state, message } = status
  return (
    <p role={state === 'error' ? 'alert' : 'status'} className={`state-message${state === 'error' ? ' bad' : state === 'saved' ? ' ok' : ''}`}>
      {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : message}
    </p>
  )
}

// The host's fields look like controls while editing, so it's clear what can be changed.
const hostField = {
  width: '100%',
  height: 32,
  marginTop: 2,
  padding: '0 8px',
  borderRadius: 6,
  border: '1px solid var(--border-2)',
  background: 'var(--surface)',
  color: 'var(--ink)',
  font: "600 15px 'Schibsted Grotesk', system-ui, sans-serif",
  cursor: 'pointer',
}

const directionsUrl = ({ lat, lng }) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`

// Pin colors per sport, same as the Map page.
const SPORT_COLORS = {
  Basketball: '#7A4A1E',
  Soccer: '#22663F',
  Volleyball: '#5B3B8C',
  'Beach volleyball': '#24598C',
  Tennis: '#2F62B0',
  Ultimate: '#22594A',
  Spikeball: '#7A5A0C',
}

// Google Maps preview of the game's location: a plain picture of the map with the same sport pin
// as the Discover map (ParkPin.jsx) on the spot, or a colored dot if the map has no Map ID
// (custom pins need one),
// with every control and gesture off so the whole thing works as one link to driving directions.
// Renders nothing at all if the Maps API can't load, so a missing key leaves the place card tidy
// rather than showing a broken grey box.
function MapPreview({ lat, lng, sport, name }) {
  const ref = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let circle = null
    let marker = null
    let pinRoot = null

    loadGoogleMaps()
      .then(() => {
        if (cancelled || !ref.current) return
        const center = { lat, lng }
        const map = new window.google.maps.Map(ref.current, {
          center,
          zoom: 16,
          mapId: MAP_ID,
          disableDefaultUI: true,
          gestureHandling: 'none',
          keyboardShortcuts: false,
          clickableIcons: false,
        })
        if (MAP_ID) {
          // The pin is drawn by React into its own element, which the marker then shows.
          return window.google.maps.importLibrary('marker').then(({ AdvancedMarkerElement }) => {
            if (cancelled) return
            const content = document.createElement('div')
            pinRoot = createRoot(content)
            pinRoot.render(<ParkPin sport={sport} />)
            marker = new AdvancedMarkerElement({ map, position: center, content, gmpClickable: false })
          })
        }
        const color = SPORT_COLORS[sport] ?? '#121316'
        // A 25 m circle is about the 12 px dot the design asks for at zoom 16, and unlike a marker
        // it needs no extra library and stays put if the map ever gains its own zoom.
        circle = new window.google.maps.Circle({ map, center, radius: 25, clickable: false, strokeColor: color, strokeWeight: 2, fillColor: color, fillOpacity: 0.85 })
      })
      .catch(() => !cancelled && setFailed(true))

    return () => {
      cancelled = true
      circle?.setMap(null)
      if (marker) marker.map = null
      // Unmount after this render finishes; React warns about unmounting a root mid-render.
      if (pinRoot) setTimeout(() => pinRoot.unmount())
    }
  }, [lat, lng, sport])

  if (failed) return null
  return (
    <div style={{ position: 'relative', isolation: 'isolate' }}>
      <div ref={ref} style={{ height: 170, background: 'var(--surface-2, #eceff3)' }} />
      {/* The link sits on top of the map instead of around it: Google puts its own "Terms" and
          "Report a map error" links in the corner, which may not be wrapped in another link. The
          overlay stops short of the bottom strip so those stay clickable. */}
      <a
        href={directionsUrl({ lat, lng })}
        target="_blank"
        rel="noreferrer"
        aria-label={`Get directions to ${name}`}
        style={{ position: 'absolute', inset: '0 0 24px 0', zIndex: 1, cursor: 'pointer' }}
      />
    </div>
  )
}

const fetchJson = async (url) => {
  const res = await fetch(url)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

// Where the back link goes and what it says, by the page the game was opened from.
const BACK = {
  discover: { path: '/discover', label: 'All games' },
  'my-games': { path: '/my-games', label: 'My games' },
  profile: { path: '/profile', label: 'Profile' },
}

// Returns to the page the game was opened from (state.from / state.backPath, set by GameRow and
// the map), with its filters. Opened from a direct link, GameView fills in `from` itself.
function BackToGames({ children, ...props }) {
  const { state } = useLocation()
  const back = BACK[state?.from] ?? BACK.discover
  return (
    <Link to={state?.backPath ?? back.path} state={state?.backState} {...props}>
      {children ?? `← ${state?.backLabel ?? back.label}`}
    </Link>
  )
}

// A whole-page state, in place of the game.
function PageState(props) {
  return (
    <main style={{ maxWidth: 'var(--page-width)', margin: '0 auto', padding: 32 }}>
      <StateBox {...props} />
    </main>
  )
}

export default function GameDetails({ gameId }) {
  const [state, setState] = useState({ status: 'loading' })
  // Bumping this loads the game again.
  const [loadAttempt, setLoadAttempt] = useState(0)

  // Client-side navigation keeps Discover's scroll position, so start at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [gameId])

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchJson(`/api/game-details/${encodeURIComponent(gameId)}`), fetchJson('/api/me')])
      .then(([game, me]) => !cancelled && setState({ status: game && me ? 'ready' : 'missing', game, me }))
      .catch((err) => !cancelled && setState({ status: 'error', message: err.message }))
    return () => {
      cancelled = true
    }
  }, [gameId, loadAttempt])

  if (state.status === 'loading') return <PageState kind="loading" message="Loading game…" />
  if (state.status === 'missing') {
    return (
      <PageState message="Game not found.">
        <BackToGames className="state-button">Back to games</BackToGames>
      </PageState>
    )
  }
  if (state.status === 'error') {
    return (
      <PageState kind="error" message="This game couldn’t be loaded.">
        <button type="button" className="state-button" onClick={() => {
          setState({ status: 'loading' })
          setLoadAttempt((attempt) => attempt + 1)
        }}>
          Try again
        </button>
        <BackToGames className="state-button outline">Back to games</BackToGames>
      </PageState>
    )
  }
  return <GameView game={state.game} me={state.me} />
}

const actionButton = {
  padding: 0,
  border: 0,
  background: 'transparent',
  color: 'var(--muted)',
  font: "600 13px 'Schibsted Grotesk', system-ui, sans-serif",
  cursor: 'pointer',
}

// One comment or reply, with its Reply / Edit / Pin / Delete actions and the inline edit and reply form.
function CommentItem({ comment, isReply = false, replyCount = 0, me, host, now, onPin, onEdit, onReply, onDelete }) {
  const [mode, setMode] = useState(null) // 'edit' | 'reply' | null
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const { author } = comment
  const isAuthor = author.id === me.id
  const isHost = me.id === host.id

  const open = (next) => {
    setMode(next)
    setDraft(next === 'edit' ? comment.body : '')
    setError(null)
  }

  const submit = async (event) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body || busy) return
    setBusy(true)
    setError(null)
    try {
      await (mode === 'edit' ? onEdit(comment, body) : onReply(comment, body))
      setMode(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'flex', gap: 12, padding: isReply ? '14px 18px 14px 66px' : 18, background: comment.pinned ? 'var(--cream)' : 'transparent', borderLeft: `4px solid ${comment.pinned ? 'var(--accent)' : 'transparent'}`, borderBottom: '1px solid var(--border)' }}>
      <Avatar userId={author.id} name={author.name} size={isReply ? 30 : 36} />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <Link
            to={isAuthor ? '/profile' : `/users/${author.id}`}
            style={{ color: 'var(--ink)', fontWeight: 700 }}
          >
            {author.name}
          </Link>
          {author.id === host.id && (
            <span style={{ padding: '2px 8px', borderRadius: 4, background: 'var(--label)', color: '#fff', fontSize: 11, fontWeight: 700 }}>Host</span>
          )}
          {comment.pinned && <span style={{ color: 'var(--accent)', fontWeight: 600 }}><span aria-hidden="true">📌 </span>Pinned</span>}
          <span style={{ color: 'var(--muted)' }}>
            {ago(comment.createdAt, now)}
            {comment.editedAt && ' · edited'}
          </span>
        </span>

        {mode === 'edit' ? null : (
          <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, overflowWrap: 'anywhere' }}>{comment.body}</p>
        )}

        {mode ? (
          <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 4px 4px 14px', borderRadius: 6, background: 'var(--fill)' }}>
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                {mode === 'edit' ? 'Edit comment' : `Reply to ${author.name}`}
              </span>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={1000}
                autoFocus
                placeholder={mode === 'edit' ? 'Edit your comment' : `Reply to ${author.name}`}
                style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', outline: 'none', color: 'var(--ink)', font: "400 15px 'Schibsted Grotesk', system-ui, sans-serif" }}
              />
              <button type="submit" disabled={busy || !draft.trim()} className="btn btn-navy btn-small">
                {busy ? 'Saving…' : mode === 'edit' ? 'Save' : 'Reply'}
              </button>
              <button type="button" onClick={() => setMode(null)} style={{ ...actionButton, padding: '0 10px' }}>
                Cancel
              </button>
            </label>
            {error && <p className="state-message bad" role="alert">{error}</p>}
          </form>
        ) : confirmingDelete ? (
          <StateBox
            kind="error"
            small
            message={replyCount > 0 ? `Delete this comment and its ${replyCount === 1 ? 'reply' : `${replyCount} replies`}?` : 'Delete this comment?'}
          >
            <button
              type="button"
              className="state-button red"
              onClick={() => {
                setConfirmingDelete(false)
                onDelete(comment)
              }}
            >
              Delete comment
            </button>
            <button type="button" className="state-button outline" onClick={() => setConfirmingDelete(false)}>
              Keep comment
            </button>
          </StateBox>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', marginTop: 2 }}>
            <button type="button" onClick={() => open('reply')} aria-label={`Reply to ${author.name}`} style={actionButton}>Reply</button>
            {isAuthor && <button type="button" onClick={() => open('edit')} aria-label="Edit your comment" style={actionButton}>Edit</button>}
            {isHost && !isReply && (
              <button type="button" onClick={() => onPin(comment)} style={actionButton}>
                {comment.pinned ? 'Unpin' : '📌 Pin'}
              </button>
            )}
            {(isAuthor || isHost) && (
              <button type="button" onClick={() => setConfirmingDelete(true)} aria-label={`Delete comment by ${author.name}`} style={{ ...actionButton, color: 'var(--error)' }}>
                Delete
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function GameView({ game: initialGame, me }) {
  const [game, setGame] = useState(initialGame)
  const [dialog, setDialog] = useState(null) // { type: 'remove', player }
  const [players, setPlayers] = useState(initialGame.players)
  const [waitlist, setWaitlist] = useState(initialGame.waitlist)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState(null)

  const [now] = useState(() => new Date())
  const { location, host } = game
  const isHost = me.id === host.id
  const [comments, setComments] = useState(initialGame.comments)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [commentError, setCommentError] = useState(null)
  const count = players.length
  const spotsLeft = game.maxPlayers - count
  const isFull = spotsLeft <= 0
  const joined = players.some((p) => p.id === me.id)
  const waitPosition = waitlist.findIndex((p) => p.id === me.id) + 1 // 0 when not waiting
  const onWaitlist = waitPosition > 0

  // Opened from a direct link, there's no page to go back to. Pick one by your part in the game
  // and store it in the history entry, so the back link and the menu's highlighted tab agree.
  const page = useLocation()
  const navigate = useNavigate()
  // Profile links from this page carry a way back here (Profile.jsx shows "← Back to game"),
  // including this page's own state, so its back link still works after the round trip.
  const profileLinkState = {
    from: page.state?.from, // keeps the same menu tab highlighted on the profile
    returnTo: { path: page.pathname + page.search, label: 'Back to game', state: page.state },
  }
  const mine = isHost || initialGame.players.some((p) => p.id === me.id) || initialGame.waitlist.some((p) => p.id === me.id)
  useEffect(() => {
    if (page.state?.from) return
    navigate(page.pathname + page.search, { replace: true, state: { ...page.state, from: mine ? 'my-games' : 'discover' } })
  }, [page.state, page.pathname, page.search, mine, navigate])
  // Roster and waitlist change together (someone leaving promotes the next in line).
  const applyLists = (lists) => {
    setPlayers(lists.players)
    setWaitlist(lists.waitlist)
  }
  // The host edits the game in place, but nothing is sent until they press Save: `edits` holds the
  // unsaved values until then. Saving returns the whole game, roster included, since raising the
  // player limit can promote people off the waitlist.
  const editor = useGameEditor(game, (saved) => {
    setGame(saved)
    applyLists(saved)
  })
  const locations = useLocations(location, isHost)
  const [edits, setEdits] = useState(null) // null when not editing
  const editing = edits !== null
  const edit = (field, value) => setEdits((current) => ({ ...current, [field]: value }))

  // Deleting the game. Offered only while editing, and only to the host; the server checks too.
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState(null)

  const runDelete = async () => {
    setConfirmDelete(false)
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteGame(game.id)
      // The game is gone, so there's nothing left to show on this page.
      navigate('/discover', { replace: true })
    } catch (err) {
      setDeleteError(err.message)
      setDeleting(false)
    }
  }

  // A game made through POST /games has a place name but no Location row, so there's no id to match
  // against the options. Empty means "no place chosen", which the select shows as a prompt.
  const savedLocationId = location.id === null ? '' : String(location.id)

  const startEditing = () => {
    editor.reset()
    setEdits({
      title: game.customTitle,
      notes: game.notes,
      sport: game.sport,
      skill: game.skill,
      locationId: savedLocationId,
      maxPlayers: String(game.maxPlayers),
      startsAt: toLocalInput(game.startsAt),
    })
  }

  const cancelEditing = () => {
    editor.reset()
    setEdits(null)
  }

  // Only the fields the host actually changed are sent. A box that's been emptied — mid-edit, or
  // cleared outright — counts as unchanged, so the field keeps the value it already has. This also
  // keeps the date out of `new Date(...).toISOString()` until it parses: this runs during render,
  // so throwing here would take the whole page down rather than just failing the save.
  const changedFields = () => {
    const changes = {}
    if (edits.title !== game.customTitle) changes.title = edits.title
    if (edits.notes !== game.notes) changes.notes = edits.notes
    if (edits.sport !== game.sport) changes.sport = edits.sport
    if (edits.skill !== game.skill) changes.skill = edits.skill
    if (edits.locationId !== '' && edits.locationId !== savedLocationId) changes.locationId = edits.locationId

    const limit = Number(edits.maxPlayers)
    if (edits.maxPlayers.trim() !== '' && Number.isFinite(limit) && edits.maxPlayers !== String(game.maxPlayers)) {
      changes.maxPlayers = limit
    }

    const startsAt = new Date(edits.startsAt)
    if (!Number.isNaN(startsAt.getTime()) && edits.startsAt !== toLocalInput(game.startsAt)) {
      changes.startsAt = startsAt.toISOString()
    }
    return changes
  }

  // Recomputed as the host types, so the Save button can show whether anything is waiting to be saved.
  const changes = editing ? changedFields() : {}
  const hasChanges = Object.keys(changes).length > 0
  const saving = editor.status?.state === 'saving'
  // How many players a lowered limit would move to the waitlist, so the host is told before saving.
  const pushedOff = editing && Number(edits.maxPlayers) >= 2 ? Math.max(0, count - Number(edits.maxPlayers)) : 0

  const saveEdits = async () => {
    if (saving) return
    // Nothing touched: close the editor without a request, since the server refuses an empty change.
    if (!hasChanges) return setEdits(null)
    if (await editor.save(changes)) setEdits(null)
  }
  const startsIn = startsInText(game.startsAt, now)
  const startClock = fmt(new Date(game.startsAt), { hour: 'numeric', minute: '2-digit' }).replace(' PM', '').replace(' AM', '')

  const submitComment = async (event) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body || posting) return
    setPosting(true)
    setCommentError(null)
    try {
      const saved = await postComment(game.id, body)
      setComments((list) => sortComments([...list, saved]))
      setDraft('')
    } catch (err) {
      setCommentError(err.message)
    } finally {
      setPosting(false)
    }
  }

  const togglePin = async (comment) => {
    setCommentError(null)
    try {
      const saved = await updateComment(game.id, comment.id, { pinned: !comment.pinned })
      setComments((list) => sortComments(list.map((c) => (c.id === saved.id ? saved : c))))
    } catch (err) {
      setCommentError(err.message)
    }
  }

  const removeComment = async (comment) => {
    setCommentError(null)
    try {
      await deleteComment(game.id, comment.id)
      setComments((list) => list.filter((c) => c.id !== comment.id && c.parentId !== comment.id))
    } catch (err) {
      setCommentError(err.message)
    }
  }

  // These two throw on failure so the comment's own form can show the error.
  const editComment = async (comment, body) => {
    const saved = await updateComment(game.id, comment.id, { body })
    setComments((list) => list.map((c) => (c.id === saved.id ? saved : c)))
  }

  // Replies attach to the top-level comment, so replying to a reply joins the same thread.
  const addReply = async (comment, body) => {
    const saved = await postComment(game.id, body, comment.parentId ?? comment.id)
    setComments((list) => sortComments([...list, saved]))
  }

  const commentActions = { me, host, now, onPin: togglePin, onEdit: editComment, onReply: addReply, onDelete: removeComment }

  // Leaving (the game or the waitlist) asks first, like on the Discover cards.
  const [confirmLeave, setConfirmLeave] = useState(false)
  // Whether the pointer is on the button: JOINED / WAITLISTED then reads LEAVE, like the cards.
  const [hovering, setHovering] = useState(false)
  const toggle = () => {
    if (joined || onWaitlist) setConfirmLeave(true)
    else runToggle()
  }

  const runToggle = async () => {
    setConfirmLeave(false)
    setBusy(true)
    setNotice(null)
    try {
      if (joined) {
        applyLists(await leaveGame(game.id))
        setNotice({ kind: 'info', text: 'You left the game.' })
      } else if (onWaitlist) {
        applyLists(await leaveWaitlist(game.id))
        setNotice({ kind: 'info', text: 'You left the waitlist.' })
      } else if (isFull) {
        const lists = await joinWaitlist(game.id)
        applyLists(lists)
        setNotice({ kind: 'success', text: `You’re #${lists.waitlist.findIndex((p) => p.id === me.id) + 1} on the waitlist. We’ll add you if a spot opens.` })
      } else {
        applyLists(await joinGame(game.id))
        setNotice({ kind: 'success', text: `You’re in. See you at ${startClock}.` })
      }
    } catch (err) {
      setNotice({ kind: 'error', text: err.message || 'Something went wrong. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  // A game that already started can't be joined or left, so its panel drops the spots left and
  // the button and just says it's over.
  const isPast = new Date(game.startsAt) <= now
  const leftText = isFull ? 'Full' : spotsLeft === 1 ? '1 spot left' : `${spotsLeft} spots left`
  const isCanceled = game.status === 'canceled'
  const buttonDisabled = busy || isHost || (isCanceled && !joined && !onWaitlist)
  // Same words and colors as the Discover cards' button (JoinButton.jsx): red JOIN, white JOIN
  // WAITLIST, navy JOINED / WAITLISTED / HOSTING that turns dark red and reads LEAVE on hover.
  const canLeave = (joined || onWaitlist) && !isHost
  const buttonKind = isHost || joined || onWaitlist ? 'mine' : isCanceled ? 'closed' : isFull ? 'waitlist' : 'open'
  const buttonLabel = busy
    ? canLeave ? 'LEAVING…' : 'JOINING…'
    : isHost
      ? 'HOSTING'
      : canLeave && hovering
        ? 'LEAVE'
        : joined
          ? 'JOINED'
          : onWaitlist
            ? 'WAITLISTED'
            : isCanceled
              ? 'CANCELED'
              : isFull
                ? 'JOIN WAITLIST'
                : 'JOIN GAME'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--ink)' }}>
      <main style={{ maxWidth: 'var(--page-width)', margin: '0 auto', padding: '28px 32px 96px', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <BackToGames style={{ alignSelf: 'flex-start', fontSize: 15, fontWeight: 600, color: 'var(--text-2)', textDecoration: 'none' }} />

        <div style={{ position: 'relative', height: 320, borderRadius: 6, overflow: 'hidden' }}>
          <img src={sportImage(game.sport)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          {startsIn && (
            <span style={{ position: 'absolute', left: 22, top: 22, display: 'flex', alignItems: 'center', gap: 8, padding: '9px 15px', borderRadius: 6, background: 'var(--ink)', color: '#fff', fontSize: 14, fontWeight: 600 }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--live)' }} />
              {startsIn}
            </span>
          )}
          <div style={{ position: 'absolute', left: 22, bottom: 22, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {editing ? (
              <>
                <PillSelect label="Sport" value={edits.sport} options={SPORTS} onChange={(value) => edit('sport', value)} />
                <PillSelect
                  label="Skill level"
                  value={edits.skill}
                  options={SKILLS}
                  icon={<FaRunning aria-hidden="true" />}
                  onChange={(value) => edit('skill', value)}
                />
              </>
            ) : (
              <>
                <Pill>{game.sport}</Pill>
                <Pill>
                  <FaRunning aria-hidden="true" style={{ marginRight: 7 }} />
                  {game.skill}
                </Pill>
              </>
            )}
          </div>
        </div>

        {/* Above both columns, so the players box on the right lines up with the When / Where tiles. */}
        <h1 style={{ ...titleFont, fontSize: 34, lineHeight: 1.1, textWrap: 'balance', marginBottom: -6 }}>
          {editing ? (
            <input
              aria-label="Game title"
              value={edits.title}
              onChange={(event) => edit('title', event.target.value)}
              maxLength={80}
              placeholder={game.title}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                margin: '-4px -12px',
                padding: '4px 12px',
                borderRadius: 6,
                border: '1px solid var(--border-2)',
                background: 'var(--surface)',
                color: 'inherit',
                font: 'inherit',
                letterSpacing: 'inherit',
              }}
            />
          ) : (
            game.title
          )}
        </h1>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 32 }}>
          <div style={{ flex: '999 1 600px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 36 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 12 }}>
                <InfoTile
                  label="When"
                  value={whenText(game.startsAt, game.durationMin, now)}
                  icon={<FaClock />}
                  control={
                    editing && (
                      // Same calendar as the Discover search bar, instead of the browser's own picker.
                      <DateTimeField value={edits.startsAt} onChange={(value) => edit('startsAt', value)} />
                    )
                  }
                />
                <InfoTile
                  label="Where"
                  value={location.name}
                  icon={<FaLocationDot />}
                  control={
                    editing && (
                      <select
                        aria-label="Location"
                        value={edits.locationId}
                        onChange={(event) => edit('locationId', event.target.value)}
                        style={hostField}
                      >
                        {/* Only for a game with no saved Location, so the box isn't showing some
                            other place as though the game were held there. */}
                        {edits.locationId === '' && <option value="">Pick a place</option>}
                        {locations.map((l) => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    )
                  }
                />
              </div>
            </div>

            {/* While editing, the section is always there so a game with no description can be given one. */}
            {(game.notes || editing) && (
              <section aria-labelledby="about" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h2 id="about" style={{ ...titleFont, fontSize: 18 }}>About this game</h2>
                {editing ? (
                  <AutoTextarea
                    aria-label="Description"
                    value={edits.notes}
                    onChange={(event) => edit('notes', event.target.value)}
                    maxLength={1000}
                    placeholder="What should players know before they turn up?"
                    style={{
                      width: '100%',
                      maxWidth: 680,
                      minHeight: 76,
                      boxSizing: 'border-box',
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: '1px solid var(--border-2)',
                      background: 'var(--surface)',
                      color: 'var(--text-2)',
                      font: "400 17px 'Schibsted Grotesk', system-ui, sans-serif",
                      lineHeight: 1.6,
                    }}
                  />
                ) : (
                  // `pre-wrap` keeps the host's line breaks and blank lines; without it HTML
                  // collapses every run of whitespace into one space.
                  <p
                    style={{
                      margin: 0,
                      fontSize: 17,
                      lineHeight: 1.6,
                      color: 'var(--text-2)',
                      maxWidth: 680,
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {game.notes}
                  </p>
                )}
              </section>
            )}

            <section aria-labelledby="roster" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                <h2 id="roster" style={{ ...titleFont, fontSize: 18 }}>Players</h2>
                <span style={{ fontSize: 15, color: 'var(--muted)' }}>
                  <strong style={{ color: 'var(--ink)' }}>{count}/{game.maxPlayers}</strong> joined
                </span>
              </div>
              {/* Every card is the same size, wide enough for a full name next to the host's Remove button. */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(270px, 100%), 1fr))', gap: 10 }}>
                {players.map((player) => {
                  const isYou = player.id === me.id
                  return (
                    <div key={player.id} style={{ ...card, display: 'flex', alignItems: 'center', gap: 10, height: 62, boxSizing: 'border-box', padding: '10px 12px', borderRadius: 6, borderColor: isYou ? 'var(--ink)' : 'var(--border)' }}>
                      <Avatar userId={player.id} name={player.name} you={isYou} />
                      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <Link
                          to={isYou ? '/profile' : `/users/${player.id}`}
                          state={profileLinkState}
                          title={player.name}
                          style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)', ...oneLine }}
                        >
                          {isYou ? 'You' : player.name}
                        </Link>
                        <span style={{ fontSize: 13, color: 'var(--muted)', ...oneLine }}>
                          {player.id === host.id ? 'Host' : player.skill ?? game.skill}
                        </span>
                      </span>
                      {isHost && !isYou && (
                        <button
                          type="button"
                          onClick={() => setDialog({ type: 'remove', player })}
                          aria-label={`Remove ${player.name}`}
                          style={{ ...actionButton, flex: 'none', color: 'var(--error)' }}
                        >
                          Remove
                        </button>
                      )}
                      {isYou && !isHost && (
                        <button
                          type="button"
                          onClick={toggle}
                          disabled={busy}
                          aria-label="Leave game"
                          title="Leave game"
                          style={{
                            flex: 'none',
                            width: 28,
                            height: 28,
                            borderRadius: 999,
                            border: 0,
                            background: 'var(--fill)',
                            color: 'var(--ink)',
                            font: '600 16px/1 system-ui, sans-serif',
                            cursor: busy ? 'default' : 'pointer',
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>

            {waitlist.length > 0 && (
              <section aria-labelledby="waitlist" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h2 id="waitlist" style={{ ...titleFont, fontSize: 18 }}>
                  Waitlist <span style={{ color: 'var(--muted)' }}>({waitlist.length})</span>
                </h2>
                <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {waitlist.map((player, i) => (
                    <li key={player.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 6, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--muted)', minWidth: 18 }}>{i + 1}</span>
                      <Avatar userId={player.id} name={player.name} size={34} />
                      <Link
                        to={player.id === me.id ? '/profile' : `/users/${player.id}`}
                        state={profileLinkState}
                        style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}
                      >
                        {player.id === me.id ? `${player.name} (you)` : player.name}
                      </Link>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => setDialog({ type: 'remove', player, waiting: true })}
                          aria-label={`Take ${player.name} off the waitlist`}
                          style={{ ...actionButton, flex: 'none', color: 'var(--error)' }}
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            <section aria-labelledby="thread" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <h2 id="thread" style={{ ...titleFont, fontSize: 18 }}>Updates &amp; comments</h2>
              <div style={{ ...card, borderRadius: 6, overflow: 'hidden' }}>
                {comments.length === 0 && (
                  <div style={{ padding: '12px 12px 0' }}>
                    <StateBox message="No comments yet." />
                  </div>
                )}
                {comments
                  .filter((c) => !c.parentId)
                  .map((c) => (
                    <Fragment key={c.id}>
                      <CommentItem comment={c} replyCount={comments.filter((r) => r.parentId === c.id).length} {...commentActions} />
                      {comments
                        .filter((r) => r.parentId === c.id)
                        .map((r) => (
                          <CommentItem key={r.id} comment={r} isReply {...commentActions} />
                        ))}
                    </Fragment>
                  ))}
                <form onSubmit={submitComment} style={{ padding: 12 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 6px 6px 16px', borderRadius: 6, background: 'var(--fill)' }}>
                    <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Comment</span>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      maxLength={1000}
                      placeholder="Add a comment for the group"
                      style={{ flex: 1, minWidth: 0, border: 0, background: 'transparent', outline: 'none', color: 'var(--ink)', font: "400 15px 'Schibsted Grotesk', system-ui, sans-serif" }}
                    />
                    <button type="submit" disabled={posting || !draft.trim()} className="btn btn-navy btn-small">
                      {posting ? 'Posting…' : 'Post'}
                    </button>
                  </label>
                  {commentError && (
                    <p className="state-message bad" role="alert" style={{ margin: '8px 0 0' }}>{commentError}</p>
                  )}
                </form>
              </div>
            </section>
          </div>

          <aside style={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 16, padding: 24, borderRadius: 6, boxShadow: '0 10px 30px rgba(18,19,22,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 44, lineHeight: 1, fontWeight: 800, letterSpacing: '-0.05em', color: 'var(--ink)' }}>
                  {count}
                  <span style={{ fontSize: 24, color: '#7C7F87' }}>/</span>
                  {editing ? (
                    <NumberStepper
                      className="limit-input"
                      aria-label="Player limit"
                      min={2}
                      max={30}
                      value={edits.maxPlayers}
                      onChange={(text) => edit('maxPlayers', text)}
                    />
                  ) : (
                    <span style={{ fontSize: 24, color: '#7C7F87' }}>{game.maxPlayers}</span>
                  )}
                </span>
                {!isPast && (
                  <span style={{ fontSize: 15, fontWeight: 700, color: isFull ? 'var(--error)' : 'var(--accent)' }}>{leftText}</span>
                )}
              </div>
              {pushedOff > 0 && (
                <p className="state-message bad" role="status">
                  Saving moves the {pushedOff === 1 ? 'last player to join' : `last ${pushedOff} players to join`} to the
                  front of the waitlist.
                </p>
              )}
              <div style={{ height: 8, borderRadius: 999, background: '#EFEFF2' }}>
                <div style={{ width: `${Math.min(100, (count / game.maxPlayers) * 100)}%`, height: 8, borderRadius: 999, background: 'var(--ink)' }} />
              </div>
              <p
                className={`state-message${notice?.kind === 'success' ? ' ok' : notice?.kind === 'error' ? ' bad' : ''}`}
                role="status"
                style={{ minHeight: 22 }}
              >
                {notice?.text ??
                  (isCanceled
                    ? 'This game was canceled.'
                    : isPast
                      ? `This game has already been played.${isHost ? ' You hosted it.' : joined ? ' You played in it.' : ''}`
                    : onWaitlist
                      ? `You’re #${waitPosition} on the waitlist.`
                      : isFull && !joined
                        ? 'This game is full. Join the waitlist to get a spot if one opens.'
                        : '')}
              </p>
              {!isPast && <button
                type="button"
                className={`join-button details-join ${buttonKind}${canLeave && hovering ? ' leave' : ''}${busy ? ' busy' : ''}`}
                onClick={toggle}
                onMouseEnter={() => setHovering(true)}
                onMouseLeave={() => setHovering(false)}
                disabled={buttonDisabled}
                aria-label={canLeave && !busy ? `${joined ? 'Joined' : 'On the waitlist'}. Leave ${joined ? 'game' : 'waitlist'}` : undefined}
              >
                {buttonLabel}
              </button>}
              {confirmLeave && (
                <ConfirmDialog
                  title={joined ? 'Leave this game?' : 'Leave the waitlist?'}
                  confirmText={joined ? 'LEAVE GAME' : 'LEAVE WAITLIST'}
                  cancelText="STAY"
                  onConfirm={runToggle}
                  onCancel={() => setConfirmLeave(false)}
                >
                  {joined
                    ? 'Your spot opens up for someone else. You can join again later if there’s still room.'
                    : 'You’ll lose your place in line. You can join the waitlist again later.'}
                </ConfirmDialog>
              )}
              {isHost && (
                <>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {/* While editing, Save is navy until something is actually changed, then turns red
                        to show there's work waiting to be saved. */}
                    <button
                      type="button"
                      onClick={editing ? saveEdits : startEditing}
                      disabled={saving}
                      className={`btn ${!editing ? 'btn-outline' : hasChanges ? 'btn-red' : 'btn-navy'}`}
                      style={{ flex: 1 }}
                    >
                      {editing ? (saving ? 'Saving…' : 'Save changes') : 'Edit game'}
                    </button>
                    {editing && (
                      <button type="button" onClick={cancelEditing} className="btn btn-outline">
                        Cancel
                      </button>
                    )}
                  </div>
                  {/* Deleting is only offered while editing, so it's never a click away from the
                      page everyone sees, and it sits apart from Save so the two aren't confused. */}
                  {editing && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      disabled={deleting || saving}
                      className="btn btn-outline"
                      style={{ marginTop: 10, width: '100%', color: 'var(--error)', borderColor: 'var(--error)' }}
                    >
                      {deleting ? 'Deleting…' : 'Delete game'}
                    </button>
                  )}
                  <SaveNote status={editor.status} />
                  {deleteError && <p className="state-message bad" role="alert">{deleteError}</p>}
                  {confirmDelete && (
                    <ConfirmDialog
                      title="Delete this game?"
                      confirmText="DELETE GAME"
                      cancelText="KEEP IT"
                      onConfirm={runDelete}
                      onCancel={() => setConfirmDelete(false)}
                    >
                      The game disappears for everyone on the roster and the waitlist, along with its
                      comments. This can’t be undone.
                    </ConfirmDialog>
                  )}
                </>
              )}
            </div>

            <div style={{ ...card, borderRadius: 6, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {/* Games made without a saved location (e.g. created through the plain /games API) have no coordinates. */}
              {location.lat != null && (
                <MapPreview key={location.id} lat={location.lat} lng={location.lng} sport={game.sport} name={location.name} />
              )}
              <div style={{ padding: '18px 20px 20px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <strong style={{ fontSize: 17, color: 'var(--ink)' }}>{location.name}</strong>
                {location.address && <span style={{ fontSize: 14, color: 'var(--muted)' }}>{location.address}</span>}
                <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: '8px 20px' }}>
                  <a href={directionsUrl(location)} target="_blank" rel="noreferrer" style={cardLink}>
                    <FaDiamondTurnRight aria-hidden="true" />
                    Get directions
                  </a>
                  <a href={calendarUrl(game)} target="_blank" rel="noreferrer" style={cardLink}>
                    <FaCalendarPlus aria-hidden="true" />
                    Add to calendar
                  </a>
                </div>
              </div>
            </div>

            <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, padding: '18px 20px', borderRadius: 6 }}>
              <Avatar userId={host.id} name={host.name} size={52} />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>Hosted by</span>
                <Link
                  to={isHost ? '/profile' : `/users/${host.id}`}
                  state={profileLinkState}
                  style={{ fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}
                >
                  {host.name}
                </Link>
                {host.bio && <span style={{ fontSize: 13, color: 'var(--muted)' }}>{host.bio}</span>}
              </span>
            </div>
          </aside>
        </div>
      </main>

      {dialog?.type === 'remove' && (
        <RemovePlayerDialog
          gameId={game.id}
          player={dialog.player}
          waiting={dialog.waiting}
          onClose={() => setDialog(null)}
          onRemoved={applyLists}
        />
      )}
    </div>
  )
}
