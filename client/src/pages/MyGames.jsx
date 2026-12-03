import { useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import GameCard from '../GameCard.jsx'
import { gameMiles } from '../distance.js'
import { hasStarted } from '../joinStatus.js'
import { sortGames } from '../sortGames.js'

// The games the signed-in user is part of, one group at a time behind a sliding switch.
//
// App already fetches /api/games with each game's `viewerStatus` for the signed-in user, so this
// page filters the list App passes down rather than asking the server again. It reuses Discover's
// GameCard and its `discover-page` class, which is where the page's colours are defined, so the
// cards and the palette match Discover exactly.

const GROUPS = [
  { status: 'host', label: 'Hosting', empty: 'You aren’t hosting any games yet.' },
  { status: 'joined', label: 'Joined', empty: 'You haven’t joined a game yet.' },
  { status: 'waitlisted', label: 'Waitlist', empty: 'You aren’t waiting on a spot anywhere.' },
]

function MyGames({ games, loading, error, userLocation, onGameChange, onReload }) {
  // The choice lives in the URL, like Discover's filters, so opening a game and coming back
  // returns to the same group.
  const [searchParams, setSearchParams] = useSearchParams()
  const tabRefs = useRef([])

  // sortGames puts games that have already started last, so upcoming ones lead each group.
  const grouped = GROUPS.map((group) => ({
    ...group,
    games: sortGames(games.filter((game) => game.viewerStatus === group.status), userLocation),
  }))
  const total = grouped.reduce((sum, group) => sum + group.games.length, 0)
  const upcoming = grouped.reduce((sum, group) => sum + group.games.filter((game) => !hasStarted(game)).length, 0)

  // Open on the group the URL asks for, else the first one that has anything in it.
  const asked = searchParams.get('show')
  const fallback = grouped.find((group) => group.games.length > 0) ?? grouped[0]
  const activeIndex = Math.max(
    0,
    grouped.findIndex((group) => group.status === asked) === -1
      ? grouped.indexOf(fallback)
      : grouped.findIndex((group) => group.status === asked),
  )
  const active = grouped[activeIndex]

  const select = (index) => {
    const next = new URLSearchParams(searchParams)
    next.set('show', grouped[index].status)
    setSearchParams(next, { replace: true })
  }

  // Left/right arrows move between groups, which is what a tablist is expected to do.
  const onKeyDown = (event) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const next = (activeIndex + step + grouped.length) % grouped.length
    select(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <main className="discover-page">
      <header style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontStyle: 'italic' }}>My games</h1>
        {!loading && !error && total > 0 && (
          <p className="sort-note">
            {upcoming === 0
              ? 'Nothing coming up. These games have already started.'
              : `${upcoming} coming up. Games that already started are at the end of each list.`}
          </p>
        )}
      </header>

      {loading && <p role="status">Loading your games…</p>}
      {error && <p role="alert">Couldn't load your games: {error}</p>}

      {!loading && !error && total === 0 && (
        <section className="card-section">
          <p role="status">
            You haven’t joined or hosted a game yet. Find one on the{' '}
            <Link className="card-link" to="/discover">Discover page</Link>.
          </p>
        </section>
      )}

      {!loading && !error && total > 0 && (
        <>
          <div className="segmented" role="tablist" aria-label="Which of your games to show" onKeyDown={onKeyDown}>
            <span className="segmented-thumb" style={{ transform: `translateX(${activeIndex * 100}%)` }} aria-hidden="true" />
            {grouped.map((group, index) => (
              <button
                key={group.status}
                type="button"
                role="tab"
                id={`my-games-tab-${group.status}`}
                aria-controls={`my-games-panel-${group.status}`}
                aria-selected={index === activeIndex}
                tabIndex={index === activeIndex ? 0 : -1}
                ref={(node) => { tabRefs.current[index] = node }}
                className="segmented-option"
                onClick={() => select(index)}
              >
                {group.label}
                <span className="segmented-count">{group.games.length}</span>
              </button>
            ))}
          </div>

          <section
            className="card-section"
            role="tabpanel"
            id={`my-games-panel-${active.status}`}
            aria-labelledby={`my-games-tab-${active.status}`}
            tabIndex={-1}
          >
            {active.games.length === 0 && <p role="status">{active.empty}</p>}
            {active.games.length > 0 && (
              <ul className="game-list">
                {active.games.map((game) => (
                  <li key={game.id}>
                    <GameCard
                      game={game}
                      miles={gameMiles(game, userLocation)}
                      onGameChange={onGameChange}
                      onReload={onReload}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  )
}

export default MyGames
