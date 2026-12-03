import { useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import GameRow from '../GameRow.jsx'
import SportIcon from '../SportIcon.jsx'
import { hasStarted } from '../joinStatus.js'
import { matchesSearch } from '../searchGames.js'
import { useGameSearch } from '../useGameSearch.jsx'
import StateBox from '../StateBox.jsx'
import { gameMiles } from '../distance.js'
import { sortGames } from '../sortGames.js'

// The games the signed-in user is part of, one group at a time behind a sliding switch.
//
// App already fetches /api/games with each game's `viewerStatus` for the signed-in user, so this
// page filters the list App passes down rather than asking the server again. It reuses Discover's
// game card (GameRow) and its `discover-page` class, which is where the page's colours are
// defined, so the cards and the palette match Discover exactly.

const GROUPS = [
  { status: 'host', label: 'Hosting', empty: 'You aren’t hosting any games yet.', searched: 'games you’re hosting' },
  { status: 'joined', label: 'Joined', empty: 'You haven’t joined a game yet.', searched: 'games you’ve joined' },
  { status: 'waitlisted', label: 'Waitlist', empty: 'You aren’t waiting on a spot anywhere.', searched: 'games you’re waiting on' },
]

function MyGames({ games, loading, error, userLocation, onGameChange, onReload }) {
  // The choice lives in the URL, like Discover's filters, so opening a game and coming back
  // returns to the same group.
  const [searchParams, setSearchParams] = useSearchParams()
  const tabRefs = useRef([])
  // sortGames puts games that have already started last, so upcoming ones lead each group.
  const mine = games.filter((game) => GROUPS.some((group) => group.status === game.viewerStatus))
  const total = mine.length // before searching: whether you're in any games at all

  // The same search bar, calendar and filters as Discover (useGameSearch.jsx), over your games.
  // Games that already started stay listed, at the end of each group.
  const {
    query, hasFilters, showAll, matches, updateSearch, clearFilters, showAllGames, renderSearchBar,
  } = useGameSearch({ games: mine, userLocation, includeStarted: true })
  const grouped = GROUPS.map((group) => ({
    ...group,
    games: sortGames(mine.filter((game) => game.viewerStatus === group.status && matches(game)), userLocation),
  }))
  const shown = grouped.reduce((sum, group) => sum + group.games.length, 0)

  // Typed something none of your games match: offer other upcoming games that do, in a dropdown
  // under the search bar, so you can open one and join it.
  const others = query && shown === 0
    ? sortGames(
      games.filter((game) => !mine.includes(game) && !hasStarted(game) && matchesSearch(game, query)),
      userLocation,
    )
    : []
  const suggestions = query && shown === 0 && (
    <div className="search-suggestions" role="region" aria-label="Other games that match">
      <p className="search-suggestions-title">
        {others.length ? `None of your games match. ${others.length} other game${others.length === 1 ? '' : 's'}:` : 'No games match.'}
      </p>
      {others.length > 0 && (
        <ul>
          {others.map((game) => (
            <li key={game.id}>
              <Link to={`/games/${game.id}`} state={{ from: 'my-games', backPath: `/my-games${window.location.search}` }}>
                <SportIcon sport={game.sport} />
                <span className="search-suggestion-title">{game.title ?? game.sport}</span>
                <span className="search-suggestion-meta">
                  {new Date(game.time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · {game.place}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )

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
    <main className="discover-page my-games-page">
      {renderSearchBar(shown, suggestions)}
      <header style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* The menu bar already says My games; this heading is for screen readers. */}
        <h1 className="visually-hidden">My games</h1>
      </header>

      {loading && <StateBox kind="loading" message="Loading your games…" />}
      {!loading && error && (
        <StateBox kind="error" message="Your games couldn’t be loaded.">
          <button type="button" className="state-button" onClick={onReload}>Try again</button>
        </StateBox>
      )}

      {!loading && !error && total === 0 && (
        <StateBox message="You haven’t joined or hosted a game yet.">
          <Link className="state-button" to="/discover">Find a game</Link>
        </StateBox>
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
            {active.games.length === 0 && (query || hasFilters || !showAll) && (
              <StateBox message={query ? `None of the ${active.searched} match “${query}”.` : `None of the ${active.searched} match your filters or dates.`}>
                {query && <button type="button" className="state-button" onClick={() => updateSearch('')}>Clear search</button>}
                {hasFilters && <button type="button" className="state-button" onClick={clearFilters}>Clear filters</button>}
                {!showAll && <button type="button" className="state-button outline" onClick={showAllGames}>Show all dates</button>}
              </StateBox>
            )}
            {active.games.length === 0 && !query && !hasFilters && showAll && (
              <StateBox message={active.empty}>
                {active.status === 'host'
                  ? <Link className="state-button" to="/create-game">Create game</Link>
                  : <Link className="state-button" to="/discover">Find a game</Link>}
              </StateBox>
            )}
            {active.games.length > 0 && (
              <ul className="game-list">
                {active.games.map((game) => (
                  <li key={game.id}>
                    <GameRow
                      game={game}
                      from="my-games"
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
