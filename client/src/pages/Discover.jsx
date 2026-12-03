import { useState } from 'react'
import GameRow from '../GameRow.jsx'
import StateBox from '../StateBox.jsx'
import SplitPane from '../SplitPane.jsx'
import GameMap from '../GameMap.jsx'
import { gameMiles } from '../distance.js'
import { sortGames } from '../sortGames.js'
import { useGameSearch } from '../useGameSearch.jsx'

// App passes in games. Discover owns the calendar and filters, the list and the map.
function Discover({ games, loading, error, userLocation, onGameChange, onReload }) {
  // The search bar, calendar and filters (shared with My Games), all kept in the URL.
  const {
    query, showAll, hasFilters, whenText, gamesText, moreFilters, searchScope,
    matches, updateSearch, showAllGames, clearFilters, renderSearchBar,
  } = useGameSearch({ games, userLocation })

  const visibleGames = sortGames(
    games.filter(matches),
    userLocation,
  )

  // The map pin you clicked, { locationId, sport }, or null for every game.
  // If the filters hide all of that pin's games, it counts as unselected.
  const [selectedPin, setSelectedPin] = useState(null)
  const inPin = (game) =>
    game.location?.id === selectedPin?.locationId && game.sport === selectedPin?.sport
  const pinGames = selectedPin ? visibleGames.filter(inPin) : []
  const pin = pinGames.length > 0 ? selectedPin : null
  const listedGames = pin ? pinGames : visibleGames

  const list = (
    <div className="discover-main">
      {/* The menu bar already says Discover; this heading is for screen readers. */}
      <h1 className="visually-hidden">Discover</h1>

      <section className="card-section" aria-label="Games">
        {pin && (
          <button type="button" className="pin-filter" aria-label={`Showing ${pinGames[0].location.name}, ${pin.sport}. Clear`} onClick={() => setSelectedPin(null)}>
            {pinGames[0].location.name} · {pin.sport} <span aria-hidden="true">✕</span>
          </button>
        )}
        {loading && <StateBox kind="loading" message="Loading games…" />}
        {!loading && error && (
          <StateBox kind="error" message="Games couldn’t be loaded.">
            <button type="button" className="state-button" onClick={onReload}>Try again</button>
          </StateBox>
        )}
        {!loading && !error && listedGames.length === 0 && (
          <StateBox message={query ? `No games match “${query}” ${searchScope}.` : `No ${gamesText} ${whenText}${moreFilters ? ' match your filters' : ''}.`}>
            {query && <button type="button" className="state-button" onClick={() => updateSearch('')}>Clear search</button>}
            {hasFilters && <button type="button" className="state-button" onClick={clearFilters}>Clear filters</button>}
            {!showAll && <button type="button" className="state-button outline" onClick={showAllGames}>Show all dates</button>}
          </StateBox>
        )}
        {!loading && !error && listedGames.length > 0 && (
          <ul className="game-list">
            {listedGames.map((game) => (
              <li key={game.id}>
                <GameRow game={game} miles={gameMiles(game, userLocation)} onGameChange={onGameChange} onReload={onReload} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {/* TODO(discover 6): Add Load more when the response has a next cursor.
          Keep existing cards visible while loading and append the next page. */}
    </div>
  )

  // Shows the same filtered games as the list. Waits for the games so it can fit around them.
  const map = (
    <aside className="discover-map" aria-label="Map of games">
      {!loading && !error && (
        <GameMap games={visibleGames} allGames={games} selected={pin} onSelect={setSelectedPin} />
      )}
    </aside>
  )

  return (
    <main className="discover-page discover-with-map">
      {renderSearchBar(visibleGames.length)}
      <SplitPane left={list} right={map} />
    </main>
  )
}

export default Discover
