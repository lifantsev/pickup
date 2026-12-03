import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import GameCard from '../GameCard.jsx'
import FilterBar from '../FilterBar.jsx'
import SearchBar from '../SearchBar.jsx'
import CalendarBar from '../CalendarBar.jsx'
import { gameMiles } from '../distance.js'
import { RADII_MI, matchesRadius, matchesSkill, matchesSport } from '../filterOptions.js'
import { hasStarted, isJoinable } from '../joinStatus.js'
import { matchesSearch } from '../searchGames.js'
import { sortGames } from '../sortGames.js'

// Local date as YYYY-MM-DD (toISOString would give the UTC day).
const dateParam = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

// App passes in games. Discover owns the calendar and filters.
function Discover({ games, loading, error, userLocation, onGameChange, onReload }) {
  const [dates] = useState(() => {
    const today = new Date()
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today)
      date.setDate(today.getDate() + index)
      return date
    })
  })

  // Filters live in the URL so they survive opening a game and coming back.
  const [searchParams, setSearchParams] = useSearchParams()
  const onlyJoinable = searchParams.get('joinable') === '1'
  const sportFilter = new Set(searchParams.getAll('sport'))
  const query = searchParams.get('q') ?? ''
  const skillFilter = new Set(searchParams.getAll('skill'))
  const radius = RADII_MI.find((miles) => String(miles) === searchParams.get('radius')) ?? null
  const matchesFilters = (game, search = query) =>
    matchesSport(game, sportFilter)
    && matchesSkill(game, skillFilter)
    // Without a location there are no distances, so the radius can't apply.
    && (userLocation === null || matchesRadius(gameMiles(game, userLocation), radius))
    && (!onlyJoinable || isJoinable(game))
    && matchesSearch(game, search)
  // Without a date in the URL, open on the first day that still has a matching game to come.
  const nextDate = dates.find((date) =>
    games.some(
      (game) => !hasStarted(game) && new Date(game.time).toDateString() === date.toDateString() && matchesFilters(game),
    ),
  )
  const selectedDate = dates.find((date) => dateParam(date) === searchParams.get('date')) ?? nextDate ?? dates[0]
  const dateFilter = selectedDate.toDateString()
  // ?date=all shows every game still to come, including ones past the calendar's seven days.
  const showAll = searchParams.get('date') === 'all'
  const matchesDate = (game) =>
    showAll ? !hasStarted(game) : new Date(game.time).toDateString() === dateFilter

  // Replaces the history entry so Back leaves Discover instead of undoing each filter.
  function updateParams(change) {
    const next = new URLSearchParams(searchParams)
    change(next)
    setSearchParams(next, { replace: true })
  }

  function updateSearch(search) {
    const onSelectedDay = showAll || games.some((game) => matchesDate(game) && matchesFilters(game, search))
    updateParams((params) => {
      if (search) params.set('q', search)
      else params.delete('q')
      // Nothing on this day: drop the date so Discover opens on the next day with a match.
      if (search && !onSelectedDay) params.delete('date')
    })
  }

  function toggleDateFilter(date) {
    updateParams((params) => params.set('date', dateParam(date)))
  }

  function toggleJoinable() {
    updateParams((params) => {
      if (onlyJoinable) params.delete('joinable')
      else params.set('joinable', '1')
    })
  }

  function toggleIn(name, selected, value) {
    const next = new Set(selected)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    updateParams((params) => {
      params.delete(name)
      next.forEach((item) => params.append(name, item))
    })
  }

  function setRadius(miles) {
    updateParams((params) => {
      if (miles === null) params.delete('radius')
      else params.set('radius', miles)
    })
  }

  // Keeps the chosen day and search.
  function clearFilters() {
    updateParams((params) => ['sport', 'skill', 'radius', 'joinable'].forEach((name) => params.delete(name)))
  }

  const searchScope = showAll ? 'among upcoming games' : nextDate ? 'on this day' : 'in the next seven days'
  const visibleGames = sortGames(
    games.filter((game) => matchesDate(game) && matchesFilters(game)),
    userLocation,
  )

  return (
    <main className="discover-page">
      <header style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontStyle: 'italic' }}>Discover</h1>
      </header>

      <SearchBar value={query} onSearch={updateSearch} />

      <CalendarBar dateFilter={dateFilter} toggleDateFilter={toggleDateFilter} dates={dates} showAll={showAll} onShowAll={() => updateParams((params) => params.set('date', 'all'))} />

      <section className="card-section" aria-labelledby="games-heading">
        <div className="games-header">
          <h2 id="games-heading">Upcoming games</h2>
          <FilterBar
            sportFilter={sportFilter}
            toggleSport={(sport) => toggleIn('sport', sportFilter, sport)}
            skillFilter={skillFilter}
            toggleSkill={(skill) => toggleIn('skill', skillFilter, skill)}
            radius={radius}
            setRadius={setRadius}
            hasLocation={userLocation !== null}
            onlyJoinable={onlyJoinable}
            onToggleJoinable={toggleJoinable}
            onClear={clearFilters}
          />
        </div>
        {loading && <p role="status">Loading games…</p>}
        {error && <p role="alert">Couldn't load games: {error}</p>}
        {!loading && !error && visibleGames.length === 0 && (
          <p role="status">
            {query ? `No games match “${query}” ${searchScope}.` : 'No games found.'}{' '}
            {query && <button type="button" className="clear-search" onClick={() => updateSearch('')}>Clear search</button>}
          </p>
        )}
        {!loading && !error && visibleGames.length > 0 && (
          <ul className="game-list">
            {visibleGames.map((game) => (
              <li key={game.id}>
                <GameCard game={game} miles={gameMiles(game, userLocation)} showDate={showAll} onGameChange={onGameChange} onReload={onReload} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {/* TODO(discover 6): Add Load more when the response has a next cursor.
          Keep existing cards visible while loading and append the next page. */}
    </main>
  )
}

export default Discover
