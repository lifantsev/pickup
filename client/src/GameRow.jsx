import { Link, useLocation } from 'react-router-dom'
import { FaLocationDot } from 'react-icons/fa6'
import { FaClock, FaRunning } from 'react-icons/fa'
import JoinButton from './JoinButton.jsx'
import SportIcon from './SportIcon.jsx'
import { sportImage } from './sports.js'

// The game card on Discover, My Games and profiles: the big card's look (info on the left,
// slanted artwork on the right). Clicking anywhere opens the game; the join button works on its own.
//
// - `from` ('discover' | 'my-games' | 'profile') tells the game's page which tab to highlight and
//   what its back link says. The link's state also carries this page's address (with its filters)
//   in `backPath`, so the back link returns exactly here.
//   `backLabel` overrides the back link's words (e.g. a friend's name on their profile), and the
//   page's own state rides along in `backState`, so going back restores it.
// - `tags` (e.g. ['Hosted']) replace the join button, for games you can't join from here.
// - `compact` is a smaller card: the map's hover preview (with `linked={false}`) and match history.
function GameRow({
  game, miles = null, onGameChange, onReload, from = 'discover', backLabel, tags = null, compact = false, linked = true,
}) {
  const { pathname, search, state } = useLocation()
  const time = new Date(game.time)
  const when = `${time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
  const sport = typeof game.sport === 'string' ? game.sport.trim() : ''
  const title = game.title ?? `${sport || 'Pickup game'} at ${game.place}`
  // "Drake Stadium Fields · 0.5 mi"
  const where = miles === null ? game.place : `${game.place} · ${miles < 0.1 ? '<0.1' : miles.toFixed(1)} mi`

  let bottom = null
  if (tags) {
    bottom = (
      <div className="row-tags">
        {tags.map((tag) => (
          <span key={tag} className={tag === 'Canceled' ? 'row-tag canceled' : 'row-tag'}>{tag}</span>
        ))}
      </div>
    )
  } else if (!linked) {
    bottom = <p className="row-count">{game.playerCount} / {game.maxPlayers} players</p>
  } else {
    bottom = (
      <div className="row-actions">
        <JoinButton game={game} onGameChange={onGameChange} onReload={onReload} />
      </div>
    )
  }

  return (
    <div className={`game-row${compact ? ' compact' : ''}${linked ? ' linked' : ''}`}>
      <div className="row-info">
        <span className="row-sport">
          <SportIcon sport={sport} />
          {sport}
        </span>
        <h3 className="row-title">
          {linked ? (
            // Its ::after covers the whole card, so the card is one big link.
            <Link className="card-link" to={`/games/${game.id}`} state={{ from, backPath: pathname + search, backLabel, backState: state }}>
              {title}
            </Link>
          ) : title}
        </h3>
        <p className="row-when"><FaClock aria-hidden="true" />{when}</p>
        {/* One line: a long place name is cut off with "…" so the skill always fits beside it. */}
        <p className="row-where">
          <span className="row-place"><FaLocationDot aria-hidden="true" /><span>{where}</span></span>
          {game.skill && (
            <>
              <span className="row-separator" aria-hidden="true">|</span>
              <span className="row-skill"><FaRunning aria-hidden="true" />{game.skill}</span>
            </>
          )}
        </p>
        {bottom}
      </div>

      <div className="row-media">
        <img src={sportImage(sport)} alt="" />
      </div>
    </div>
  )
}

export default GameRow
