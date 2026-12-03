import { Link, useLocation } from 'react-router-dom'
import { FaLocationPin } from 'react-icons/fa6'
import { FaClock, FaRunning } from 'react-icons/fa'
import JoinButton from './JoinButton.jsx'
import SportIcon from './SportIcon.jsx'
import { sportImage } from './sports.js'

// The game card on Discover and My Games: the big card's look (info on the left, slanted artwork
// on the right), kept to four short lines. Clicking anywhere opens the game; the join button works
// on its own. `compact` makes the smaller copy in the map's hover preview (no button, not a link).
function GameRow({ game, miles = null, onGameChange, onReload, compact = false }) {
  const { search } = useLocation()
  const time = new Date(game.time)
  const when = `${time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
  const sport = typeof game.sport === 'string' ? game.sport.trim() : ''
  const title = game.title ?? `${sport || 'Pickup game'} at ${game.place}`
  // "Drake Stadium Fields · 0.5 mi"
  const where = miles === null ? game.place : `${game.place} · ${miles < 0.1 ? '<0.1' : miles.toFixed(1)} mi`

  return (
    <div className={compact ? 'game-row compact' : 'game-row'}>
      <div className="row-info">
        <span className="row-sport">
          <SportIcon sport={sport} />
          {sport}
        </span>
        <h3 className="row-title">
          {compact ? title : (
            // Its ::after covers the whole card, so the card is one big link.
            <Link className="card-link" to={`/games/${game.id}`} state={{ discoverSearch: search }}>
              {title}
            </Link>
          )}
        </h3>
        <p className="row-when"><FaClock aria-hidden="true" />{when}</p>
        {/* One line: a long place name is cut off with "…" so the skill always fits beside it. */}
        <p className="row-where">
          <span className="row-place"><FaLocationPin aria-hidden="true" /><span>{where}</span></span>
          <span className="row-separator" aria-hidden="true">|</span>
          <span className="row-skill"><FaRunning aria-hidden="true" />{game.skill}</span>
        </p>
        {compact ? (
          <p className="row-count">{game.playerCount} / {game.maxPlayers} players</p>
        ) : (
          <div className="row-actions">
            <JoinButton game={game} onGameChange={onGameChange} onReload={onReload} />
          </div>
        )}
      </div>

      <div className="row-media">
        <img src={sportImage(sport)} alt="" />
      </div>
    </div>
  )
}

export default GameRow
