import { Link, useLocation } from 'react-router-dom'
import { FaChevronRight, FaLocationDot } from 'react-icons/fa6'
import { FaClock, FaRunning } from 'react-icons/fa'
import JoinButton from './JoinButton.jsx'
import { sportImage } from './sports.js'

// TODOs for the diagonal card layout are in index.css and todo.txt.
function GameCard({ game, miles, showDate, onGameChange, onReload }) {
  const { search } = useLocation()
  const startsAt = new Date(game.time).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
  const day = new Date(game.time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  const sport = typeof game.sport === 'string' ? game.sport.trim() : ''
  const title = game.title ?? `${sport || 'Pickup game'} at ${game.place}`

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
            <span className="card-label"><FaLocationDot aria-hidden="true" /><span>{game.place}{miles !== null && ` · ${miles < 0.1 ? '<0.1' : miles.toFixed(1)} mi`}</span></span>
            <span className="card-label-separator" aria-hidden="true">|</span>
            <span className="card-label"><FaRunning aria-hidden="true" /><span>{game.skill}</span></span>
          </div>
          <div className="card-actions">
            <JoinButton game={game} onGameChange={onGameChange} onReload={onReload} />
            <Link className="details-button" to={detailsTo} state={detailsState} aria-label={`Details for ${title}`}>
              DETAILS
              <span className="details-chevrons" aria-hidden="true">
                <FaChevronRight />
                <FaChevronRight />
                <FaChevronRight />
              </span>
            </Link>
          </div>
        </div>
      </div>

      <div className="card-media">
        <img className="card-image" src={sportImage(sport)} alt="" />
      </div>
    </div>
  )
}

export default GameCard
