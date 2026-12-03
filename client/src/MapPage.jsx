import { useEffect, useMemo, useState } from 'react'
import { APIProvider, AdvancedMarker, Map } from '@vis.gl/react-google-maps'
import { api } from './api.js'
import CalendarBar from './CalendarBar.jsx'
import FilterBar from './FilterBar.jsx'
import GameCard from './GameCard.jsx'
import { gameMiles } from './distance.js'
import './MapPage.css'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID

// Where the map centers when there are no parks to fit around.
const UCLA = { lat: 34.0689, lng: -118.4452 }

// Fit the map around the given parks instead of hard-coding a zoom level.
// Returns null when there are none: Math.max() of nothing is -Infinity, which would
// give Google Maps an impossible box.
function boundsAround(locations) {
  if (locations.length === 0) return null
  const lats = locations.map((l) => l.lat)
  const lngs = locations.map((l) => l.lng)
  return {
    north: Math.max(...lats),
    south: Math.min(...lats),
    east: Math.max(...lngs),
    west: Math.min(...lngs),
    padding: 60,
  }
}

// `games`, `gamesLoading` and `gamesError` come from App, which loads the games once for every page.
// The games keep the API's shape (`time`, `place`, ...) so they can go straight into Discover's GameCard.
function MapPage({ games: allGames, gamesLoading, gamesError, userLocation, onGameChange, onReload }) {
  // The same 7-day strip Discover shows.
  const [dates] = useState(() => {
    const today = new Date()
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today)
      date.setDate(today.getDate() + i)
      return date
    })
  })

  const [locations, setLocations] = useState([])
  const [locationsLoading, setLocationsLoading] = useState(true)
  const [locationsError, setLocationsError] = useState(null)

  useEffect(() => {
    // If the page closes before the request finishes, ignore the late answer.
    let cancelled = false
    api('GET', '/api/locations')
      .then((rows) => {
        if (!cancelled) setLocations(rows)
      })
      .catch((err) => {
        if (!cancelled) setLocationsError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLocationsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const loading = gamesLoading || locationsLoading
  const error = gamesError || locationsError

  // id -> location, built once per locations list, so each game finds its park in one step
  // instead of searching the whole list.
  const locationsById = useMemo(
    () => Object.fromEntries(locations.map((l) => [l.id, l])),
    [locations],
  )

  // Filters. Nothing is selected at first, so the map shows every upcoming game.
  // `day` is a date string like "Wed Dec 02 2026" (what CalendarBar compares against), or null for all days.
  const [query, setQuery] = useState('')
  const [day, setDay] = useState(null)
  const [sportFilter, setSportFilter] = useState(() => new Set())
  const [onlyJoinable, setOnlyJoinable] = useState(false)
  const [selectedLocationId, setSelectedLocationId] = useState(null)

  // Clicking the selected day again goes back to all days.
  function toggleDay(date) {
    const clicked = date.toDateString()
    setDay((previous) => (previous === clicked ? null : clicked))
  }

  // Same as Discover: a Set, so several sports can be on at once.
  function toggleSport(sport) {
    setSportFilter((previous) => {
      const next = new Set(previous)
      if (next.has(sport)) next.delete(sport)
      else next.add(sport)
      return next
    })
  }

  // Every filter narrows the same list, so the markers and the cards always agree.
  const now = new Date()
  const q = query.trim().toLowerCase()
  // Compare sports in lowercase, like Discover, so "Beach Volleyball" and "Beach volleyball" match.
  const selectedSports = new Set(Array.from(sportFilter, (s) => s.toLowerCase()))
  const games = allGames.filter((g) => {
    const startsAt = new Date(g.time)
    const location = locationsById[g.locationId]
    if (startsAt < now) return false // already started
    if (day && startsAt.toDateString() !== day) return false
    if (selectedSports.size > 0 && !selectedSports.has(g.sport.toLowerCase())) return false
    if (onlyJoinable && g.playerCount >= g.maxPlayers) return false
    // Search matches the title, the sport ("soccer") or the park's name.
    // A game can have no location (locationId is optional), so `location` may be undefined.
    const title = g.title ?? ''
    if (
      q &&
      !title.toLowerCase().includes(q) &&
      !g.sport.toLowerCase().includes(q) &&
      !location?.name.toLowerCase().includes(q)
    )
      return false
    return true
  })

  // How many matching games each park has. Only parks with at least one get a marker.
  const gameCounts = {}
  for (const g of games) gameCounts[g.locationId] = (gameCounts[g.locationId] ?? 0) + 1
  const shownLocations = locations.filter((l) => gameCounts[l.id] > 0)

  // The first view fits around every park that has any upcoming game.
  const parksWithGames = locations.filter((l) =>
    allGames.some((g) => g.locationId === l.id && new Date(g.time) >= now),
  )
  const bounds = boundsAround(parksWithGames)
  const camera = bounds ? { defaultBounds: bounds } : { defaultCenter: UCLA, defaultZoom: 14 }

  // The list on the right: the selected park's games, or every matching game when no park
  // is selected. Soonest first.
  const selectedLocation = locationsById[selectedLocationId]
  const listedGames = (
    selectedLocation ? games.filter((g) => g.locationId === selectedLocationId) : games
  ).toSorted((a, b) => new Date(a.time) - new Date(b.time))

  return (
    <main className="discover-page map-page">
      <header>
        <h1>Map</h1>
      </header>

      <label className="map-search">
        <span>Search parks and games</span>
        <input
          type="search"
          placeholder="Park, sport or keyword"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>

      <CalendarBar dateFilter={day} toggleDateFilter={toggleDay} dates={dates} />

      <FilterBar
        sportFilter={sportFilter}
        toggleSport={toggleSport}
        onlyJoinable={onlyJoinable}
        onToggleJoinable={() => setOnlyJoinable((previous) => !previous)}
      />

      {loading && <p role="status">Loading the map…</p>}
      {error && <p role="alert">Couldn't load the map: {error}</p>}

      {/* Map on the left, the selected park's games on the right (stacked on phones). */}
      {!loading && !error && (
        <div className="map-layout">
          {/* Custom markers (AdvancedMarker) only work on a map with a Map ID, so both are required. */}
          {API_KEY && MAP_ID ? (
            <APIProvider apiKey={API_KEY}>
              <Map
                className="map-canvas"
                mapId={MAP_ID}
                {...camera}
                disableDefaultUI
                zoomControl
                clickableIcons={false}
                // "greedy": scrolling zooms and dragging pans right away, like on Google Maps.
                gestureHandling="greedy"
                onClick={() => setSelectedLocationId(null)}
              >
                {shownLocations.map((location) => {
                  const selected = location.id === selectedLocationId
                  const count = gameCounts[location.id]
                  return (
                    <AdvancedMarker
                      key={location.id}
                      position={{ lat: location.lat, lng: location.lng }}
                      title={location.name}
                      // The selected pin draws on top of nearby ones.
                      zIndex={selected ? 10 : 1}
                      // Clicking the selected pin again goes back to all games.
                      onClick={() => setSelectedLocationId(selected ? null : location.id)}
                    >
                      {/* The park's name shows on hover (the marker's title) and above the cards. */}
                      <div className={selected ? 'park-pin selected' : 'park-pin'}>
                        <span className="park-pin-count">{count}</span>
                      </div>
                    </AdvancedMarker>
                  )
                })}
              </Map>
            </APIProvider>
          ) : (
            <p className="map-missing-key">
              Add VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAP_ID to client/.env, then restart the
              client.
            </p>
          )}

          <section className="map-side" aria-labelledby="park-heading">
            <h2 id="park-heading">{selectedLocation ? selectedLocation.name : 'Upcoming games'}</h2>
            {listedGames.length > 0 ? (
              <ul className="game-list">
                {listedGames.map((game) => (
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
            ) : (
              <p className="map-side-empty">
                {selectedLocation
                  ? `No games at ${selectedLocation.name} match your filters.`
                  : 'No upcoming games match your filters.'}
              </p>
            )}
          </section>
        </div>
      )}
    </main>
  )
}

export default MapPage
