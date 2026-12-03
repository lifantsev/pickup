import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import GameRow from '../GameRow.jsx'
import StateBox from '../StateBox.jsx'
import FilterPanel from '../FilterPanel.jsx'
import SearchBar from '../SearchBar.jsx'
import DateRangeButton from '../DateRangeButton.jsx'
import SplitPane from '../SplitPane.jsx'
import GameMap from '../GameMap.jsx'
import { gameMiles } from '../distance.js'
import { RADII_MI, matchesRadius, matchesSkill, matchesSport } from '../filterOptions.js'
import { hasStarted, isJoinable } from '../joinStatus.js'
import { matchesSearch } from '../searchGames.js'
import { sortGames } from '../sortGames.js'

// Local date as YYYY-MM-DD (toISOString would give the UTC day).
const dateParam = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

// The other way: "2026-12-20" -> that day at local midnight, or null if it isn't a date.
const parseDateParam = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '')
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null
}

// The day after `date`, at midnight. Date ranges include their last day, so games are matched
// with "start <= time < day after the end".
const nextDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)

// App passes in games. Discover owns the calendar and filters, the list and the map.
function Discover({ games, loading, error, userLocation, onGameChange, onReload }) {
  // The calendar can't pick days before this.
  const [today] = useState(() => new Date())
  // Where the search bar goes: a spot in the menu bar, next to the logo (see MenuBar.jsx).
  const [searchSlot, setSearchSlot] = useState(null)
  useEffect(() => setSearchSlot(document.getElementById('menu-bar-search')), [])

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
  // Dates: ?date=YYYY-MM-DD for one day, or ?from=…&to=… for a range (both days included).
  // Without either, every game still to come shows, soonest first.
  let rangeFrom = parseDateParam(searchParams.get('date')) ?? parseDateParam(searchParams.get('from'))
  let rangeTo = parseDateParam(searchParams.get('date')) ?? parseDateParam(searchParams.get('to')) ?? rangeFrom
  if (rangeFrom && rangeTo < rangeFrom) [rangeFrom, rangeTo] = [rangeTo, rangeFrom]
  const showAll = rangeFrom === null
  const singleDay = !showAll && rangeFrom.toDateString() === rangeTo.toDateString()
  const matchesDate = (game) => {
    const time = new Date(game.time)
    return showAll ? !hasStarted(game) : time >= rangeFrom && time < nextDay(rangeTo)
  }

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
      // Nothing on these days: go back to all games so the search can find something.
      if (search && !onSelectedDay) clearDates(params)
    })
  }

  function clearDates(params) {
    ;['date', 'from', 'to'].forEach((name) => params.delete(name))
  }

  function showAllGames() {
    updateParams(clearDates)
  }

  // From the calendar: one day becomes ?date=, a range ?from=&to=.
  function pickRange(from, to) {
    updateParams((params) => {
      clearDates(params)
      if (from.toDateString() === to.toDateString()) params.set('date', dateParam(from))
      else {
        params.set('from', dateParam(from))
        params.set('to', dateParam(to))
      }
    })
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

  // "coming up", "on Thu, Dec 10" or "from Dec 9 to Dec 15", for the line above the list.
  const shortDay = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const whenText = showAll
    ? 'coming up'
    : singleDay
      ? `on ${rangeFrom.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
      : `from ${shortDay(rangeFrom)} to ${shortDay(rangeTo)}`
  // "games", or "open soccer games" when those filters are on, for the empty state.
  const hasFilters = sportFilter.size > 0 || skillFilter.size > 0 || radius !== null || onlyJoinable
  const onlySport = sportFilter.size === 1 ? `${[...sportFilter][0].toLowerCase()} ` : ''
  const gamesText = `${onlyJoinable ? 'open ' : ''}${onlySport}games`
  const moreFilters = sportFilter.size > 1 || skillFilter.size > 0 || radius !== null
  const searchScope = showAll ? 'among upcoming games' : singleDay ? 'on this day' : 'on these days'
  const visibleGames = sortGames(
    games.filter((game) => matchesDate(game) && matchesFilters(game)),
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

  // In the menu bar: search, then the calendar and filter buttons inside the bar.
  const searchBar = (
    <SearchBar value={query} onSearch={updateSearch}>
      <DateRangeButton
        from={rangeFrom}
        to={rangeTo}
        showsChoice={!showAll}
        minDate={today}
        onChange={pickRange}
        onClear={showAllGames}
      />
      <FilterPanel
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
        resultCount={visibleGames.length}
      />
    </SearchBar>
  )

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
      {searchSlot && createPortal(searchBar, searchSlot)}
      <SplitPane left={list} right={map} />
    </main>
  )
}

export default Discover
