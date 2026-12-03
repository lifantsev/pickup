import { useEffect, useState } from 'react'
import { IoPerson } from 'react-icons/io5'
import { joinGame, joinWaitlist, leaveGame, leaveWaitlist } from './api.js'
import { joinStatus } from './joinStatus.js'
import ConfirmDialog from './ConfirmDialog.jsx'

// What each button action calls, shows while it runs, and makes you afterwards.
const actions = {
  join: { run: joinGame, busyText: 'JOINING…', viewerStatus: 'joined' },
  leave: { run: leaveGame, busyText: 'LEAVING…', viewerStatus: 'none' },
  joinWaitlist: { run: joinWaitlist, busyText: 'JOINING…', viewerStatus: 'waitlisted' },
  leaveWaitlist: { run: leaveWaitlist, busyText: 'LEAVING…', viewerStatus: 'none' },
}

// The wording of the "are you sure?" pop-up for leaving.
const leaveCopy = {
  leave: {
    title: 'Leave this game?',
    body: 'Your spot opens up for someone else. You can join again later if there’s still room.',
    button: 'LEAVE GAME',
  },
  leaveWaitlist: {
    title: 'Leave the waitlist?',
    body: 'You’ll lose your place in line. You can join the waitlist again later.',
    button: 'LEAVE WAITLIST',
  },
}

// The JOIN / JOINED / WAITLIST button with the player count, shared by GameCard and GameRow.
// After joining it reads JOINED and offers LEAVE on hover; leaving asks first.
function JoinButton({ game, onGameChange, onReload }) {
  const [busy, setBusy] = useState(false)
  const [joinError, setJoinError] = useState(null)
  // "You're in." beside the button for a few seconds after joining.
  const [justJoined, setJustJoined] = useState(false)
  useEffect(() => {
    if (!justJoined) return
    const timer = setTimeout(() => setJustJoined(false), 4000)
    return () => clearTimeout(timer)
  }, [justJoined])
  // Whether to offer LEAVE. Set when the pointer arrives, so right after joining you see JOINED.
  const [showLeave, setShowLeave] = useState(false)
  // Whether the "Leave this game?" pop-up is open.
  const [confirming, setConfirming] = useState(false)
  const { label, kind, action } = joinStatus(game)
  const canLeave = action === 'leave' || action === 'leaveWaitlist'

  const handleClick = (event) => {
    if (event.detail > 1) return // the second click of a double-click would undo the first
    if (canLeave) setConfirming(true) // leaving asks first
    else run()
  }

  const run = async () => {
    setConfirming(false)
    setBusy(true)
    setJoinError(null)
    setJustJoined(false)
    try {
      const { run: request, viewerStatus } = actions[action]
      const { players } = await request(game.id)
      onGameChange(game.id, { playerCount: players.length, viewerStatus })
      setJustJoined(action === 'join')
    } catch (err) {
      setJoinError(err.message)
      onReload() // the card was probably out of date, e.g. someone took the last spot
    } finally {
      setBusy(false)
      setShowLeave(false)
    }
  }

  const buttonText = busy ? actions[action]?.busyText : canLeave && showLeave ? 'LEAVE' : label

  return (
    <>
      <button
        type="button"
        className={`join-button ${kind}${canLeave && showLeave ? ' leave' : ''}${busy ? ' busy' : ''}`}
        aria-busy={busy}
        onClick={handleClick}
        onMouseEnter={() => setShowLeave(true)}
        onMouseLeave={() => setShowLeave(false)}
        disabled={busy || !action}
        aria-label={canLeave && !busy ? `${label}, ${game.playerCount} of ${game.maxPlayers} players. Leave ${action === 'leave' ? 'game' : 'waitlist'}` : undefined}
      >
        {/* Fixed width, so JOIN -> JOINING… -> JOINED never changes the button's size. */}
        <span className={`join-label ${action ?? kind}`}>{buttonText}</span>
        <span className="join-count">
          <IoPerson aria-hidden="true" />
          {game.playerCount} / {game.maxPlayers}
        </span>
      </button>
      {justJoined && <p className="state-message ok" role="status">You’re in.</p>}
      {joinError && <p className="state-message bad" role="alert">{joinError}</p>}
      {confirming && (
        <ConfirmDialog
          title={leaveCopy[action].title}
          confirmText={leaveCopy[action].button}
          cancelText="STAY"
          onConfirm={run}
          onCancel={() => setConfirming(false)}
        >
          {leaveCopy[action].body}
        </ConfirmDialog>
      )}
    </>
  )
}

export default JoinButton
