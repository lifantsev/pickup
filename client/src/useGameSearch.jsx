import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import FilterPanel from './FilterPanel.jsx'
import SearchBar from './SearchBar.jsx'
import DateRangeButton from './DateRangeButton.jsx'
import { gameMiles } from './distance.js'
import { RADII_MI, matchesRadius, matchesSkill, matchesSport } from './filterOptions.js'
import { hasStarted, isJoinable } from './joinStatus.js'
import { matchesSearch } from './searchGames.js'

// The search bar in the menu bar, with its calendar and filter buttons, shared by Discover and
// My Games. Everything it sets lives in the URL (?q, ?date / ?from&to, ?sport, ?skill, ?radius,
// ?joinable), so it survives opening a game and coming back.
//
// `games` is the list the page searches. `includeStarted` keeps games that already started when
// no date is picked (My Games shows them at the end; Discover hides them).
//
// Returns `matches(game)` for the page's list, the words the empty states use, the actions their
// buttons need, and `renderSearchBar(resultCount, extra)` to put the bar in the menu bar
// (`extra` goes inside the bar, e.g. My Games' suggestions dropdown).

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

export function useGameSearch({ games, userLocation, includeStarted = false }) {
  // The calendar can't pick days before this.
  const [today] = useState(() => new Date())
  // Where the search bar goes: a spot in the menu bar, next to the logo (see MenuBar.jsx).
  const [searchSlot, setSearchSlot] = useState(null)
  useEffect(() => setSearchSlot(document.getElementById('menu-bar-search')), [])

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
  let rangeFrom = parseDateParam(searchParams.get('date')) ?? parseDateParam(searchParams.get('from'))
  let rangeTo = parseDateParam(searchParams.get('date')) ?? parseDateParam(searchParams.get('to')) ?? rangeFrom
  if (rangeFrom && rangeTo < rangeFrom) [rangeFrom, rangeTo] = [rangeTo, rangeFrom]
  const showAll = rangeFrom === null
  const singleDay = !showAll && rangeFrom.toDateString() === rangeTo.toDateString()
  const matchesDate = (game) => {
    if (showAll) return includeStarted || !hasStarted(game)
    const time = new Date(game.time)
    return time >= rangeFrom && time < nextDay(rangeTo)
  }
  const matches = (game) => matchesDate(game) && matchesFilters(game)

  // Replaces the history entry so Back leaves the page instead of undoing each filter.
  function updateParams(change) {
    const next = new URLSearchParams(searchParams)
    change(next)
    setSearchParams(next, { replace: true })
  }

  function clearDates(params) {
    ;['date', 'from', 'to'].forEach((name) => params.delete(name))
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

  const showAllGames = () => updateParams(clearDates)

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

  // Keeps the chosen days and search.
  function clearFilters() {
    updateParams((params) => ['sport', 'skill', 'radius', 'joinable'].forEach((name) => params.delete(name)))
  }

  // Words for the empty states: "coming up", "on Thu, Dec 10" or "from Dec 9 to Dec 15", and
  // "games" or "open soccer games" when those filters are on.
  const shortDay = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const whenText = showAll
    ? 'coming up'
    : singleDay
      ? `on ${rangeFrom.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
      : `from ${shortDay(rangeFrom)} to ${shortDay(rangeTo)}`
  const hasFilters = sportFilter.size > 0 || skillFilter.size > 0 || radius !== null || onlyJoinable
  const onlySport = sportFilter.size === 1 ? `${[...sportFilter][0].toLowerCase()} ` : ''
  const gamesText = `${onlyJoinable ? 'open ' : ''}${onlySport}games`
  const moreFilters = sportFilter.size > 1 || skillFilter.size > 0 || radius !== null
  const searchScope = showAll ? 'among upcoming games' : singleDay ? 'on this day' : 'on these days'

  // The bar itself, put into the menu bar: search, then the calendar and filter buttons.
  const renderSearchBar = (resultCount, extra = null) =>
    searchSlot && createPortal(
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
          resultCount={resultCount}
        />
        {extra}
      </SearchBar>,
      searchSlot,
    )

  return {
    query, showAll, hasFilters, whenText, gamesText, moreFilters, searchScope,
    matches, updateSearch, showAllGames, clearFilters, renderSearchBar,
  }
}
