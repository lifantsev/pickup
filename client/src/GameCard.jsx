import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import basketballImg from './assets/images/basketball-court.svg'
import soccerImg from './assets/images/soccer-pitch.svg'
import volleyballImg from './assets/images/beach-volleyball-court.svg'
import { FaChevronRight, FaLocationPin } from 'react-icons/fa6'
import { FaClock, FaRunning } from 'react-icons/fa'
import { IoPerson } from 'react-icons/io5'
import { joinGame, leaveGame } from './api.js'
import { joinStatus } from './joinStatus.js'

const sportImages = {
  basketball: basketballImg,
  soccer: soccerImg,
  'beach volleyball': volleyballImg,
}

// TODOs for the diagonal card layout are in index.css and todo.txt.
function GameCard({ game, miles, showDate, onGameChange, onReload }) {
  const { search } = useLocation()
  const [busy, setBusy] = useState(false)
  const [joinError, setJoinError] = useState(null)
  // Whether to offer LEAVE. Set when the pointer arrives, so right after joining you see JOINED.
  const [showLeave, setShowLeave] = useState(false)
  const { label, kind } = joinStatus(game)
  const joined = kind === 'joined'

  const handleJoinClick = async (event) => {
    if (event.detail > 1) return // the second click of a double-click would undo the first
    setBusy(true)
    setJoinError(null)
    try {
      const { players } = await (joined ? leaveGame(game.id) : joinGame(game.id))
      onGameChange(game.id, { playerCount: players.length, viewerStatus: joined ? 'none' : 'joined' })
    } catch (err) {
      setJoinError(err.message)
      onReload() // the card was probably out of date, e.g. someone took the last spot
    } finally {
      setBusy(false)
      setShowLeave(false)
    }
  }

  const buttonText = busy ? (joined ? 'LEAVING…' : 'JOINING…') : joined && showLeave ? 'LEAVE' : label

  const startsAt = new Date(game.time).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  const day = new Date(game.time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const sport = typeof game.sport === 'string' ? game.sport.trim() : ''
  const title = game.title ?? `${sport || 'Pickup game'} at ${game.place}`
  const image = sport ? sportImages[sport.toLowerCase()] : null

  const detailsTo = `/games/${game.id}`
  const detailsState = { discoverSearch: search }

  return (
    <div className="game-card">
      <div className="card-information">
        <div className="card-header">
          <h2 className="card-game-sport">{sport}</h2>
          <h2 className="card-game-title">
            <Link className="card-link" to={detailsTo} state={detailsState}>{title}</Link>
          </h2>
          <div className="card-more-info">
            <span className="card-label time-label"><FaClock aria-hidden="true" /><span>{showDate ? `${day} · ${startsAt}` : startsAt}</span></span>
          </div>
        </div>
        <div className="card-footer">
          <div className="card-location-section">
            <span className="card-label"><FaLocationPin aria-hidden="true" /><span>{game.place}{miles !== null && ` · ${miles < 0.1 ? '<0.1' : miles.toFixed(1)} mi`}</span></span>
            <span className="card-label-separator" aria-hidden="true">|</span>
            <span className="card-label"><FaRunning aria-hidden="true" /><span>{game.skill}</span></span>
          </div>
          <div className="card-actions">
            <button
              type="button"
              className={`join-button ${kind}${joined && showLeave ? ' leave' : ''}`}
              onClick={handleJoinClick}
              onMouseEnter={() => setShowLeave(true)}
              onMouseLeave={() => setShowLeave(false)}
              disabled={busy || (kind !== 'open' && !joined)}
              aria-label={joined && !busy ? `Joined, ${game.playerCount} of ${game.maxPlayers} players. Leave game` : undefined}
            >
              <span className={joined ? 'join-label' : undefined}>{buttonText}</span>
              <span className="join-count">
                <IoPerson aria-hidden="true" />
                {game.playerCount} / {game.maxPlayers}
              </span>
            </button>
            <Link className="details-button" to={detailsTo} state={detailsState} aria-label={`Details for ${title}`}>
              DETAILS
              <span className="details-chevrons" aria-hidden="true">
                <FaChevronRight />
                <FaChevronRight />
                <FaChevronRight />
              </span>
            </Link>
          </div>
          {joinError && <p className="join-error" role="alert">{joinError}</p>}
        </div>
      </div>

      {image && (
        <div className="card-media">
          <img className="card-image" src={image} alt="" />
        </div>
      )}
    </div>
  )
}

export default GameCard
