import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { APIProvider, AdvancedMarker, Map } from '@vis.gl/react-google-maps'
import GameRow from './GameRow.jsx'
import { hasStarted } from './joinStatus.js'
import ParkPin from './ParkPin.jsx'
import './GameMap.css'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID

// Where the map centers when there are no parks to fit around.
const UCLA = { lat: 34.0689, lng: -118.4452 }

// Only games with a park that has coordinates can go on the map.
const placed = (game) => game.location?.lat != null && game.location?.lng != null

// How long (ms) the pointer rests on a pin before its preview opens, so sweeping across the map
// doesn't flash previews, and how long the preview stays after the pointer leaves.
const OPEN_DELAY = 120
const CLOSE_DELAY = 500

// Zoomed out further than this, a park's pins stack on top of each other (hovering the stack
// fans them out); zoomed in this far or more, they sit side by side. 15 is about street level.
const SPREAD_ZOOM = 15

// One marker per park, holding one pin per sport played there, side by side:
// [{ location, pins: [{ key, sport, games }] }]. Sharing one marker keeps a park's pins together
// when the map zooms. With several pins, each tip sits a little to the side of the park's spot.
function parksFor(games) {
  const parks = new globalThis.Map()
  for (const game of games.filter(placed)) {
    const park = parks.get(game.location.id) ?? { location: game.location, pins: new globalThis.Map() }
    const key = `${game.location.id}:${game.sport}`
    const pin = park.pins.get(key) ?? { key, sport: game.sport, games: [] }
    pin.games.push(game)
    park.pins.set(key, pin)
    parks.set(game.location.id, park)
  }
  return [...parks.values()].map((park) => ({ ...park, pins: [...park.pins.values()] }))
}

// Fit the map around the given games' parks. A tiny box (one park) is widened so the map
// doesn't zoom all the way in. Returns null when there are none.
function boundsAround(games) {
  const spots = games.filter(placed).map((g) => g.location)
  if (spots.length === 0) return null
  const lats = spots.map((l) => l.lat)
  const lngs = spots.map((l) => l.lng)
  const pad = 0.005
  return {
    north: Math.max(...lats) + pad,
    south: Math.min(...lats) - pad,
    east: Math.max(...lngs) + pad,
    west: Math.min(...lngs) - pad,
    padding: 60,
  }
}

// The game a pin's preview shows: the next one still to come (or the latest, if all started).
function nextGame(games) {
  const sorted = [...games].sort((a, b) => new Date(a.time) - new Date(b.time))
  return sorted.find((game) => !hasStarted(game)) ?? sorted[sorted.length - 1]
}

// The small card above a hovered pin, like Google Maps: the pin's next game as a mini game card,
// and how many more games are there. Clicking it opens that game.
function PinPreview({ pin }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const game = nextGame(pin.games)
  const more = pin.games.length - 1
  return (
    <div
      className="pin-preview"
      role="tooltip"
      onClick={(event) => {
        event.stopPropagation()
        navigate(`/games/${game.id}`, { state: { from: 'discover', backPath: pathname + search } })
      }}
    >
      <GameRow game={game} compact linked={false} />
      {more > 0 && (
        <p className="pin-preview-more">
          +{more} more game{more === 1 ? '' : 's'} here
        </p>
      )}
    </div>
  )
}

// The Discover map. `games` are the ones that pass Discover's filters; `allGames` only sets
// the first view. `selected` is { locationId, sport } or null, and `onSelect` changes it.
function GameMap({ games, allGames, selected, onSelect }) {
  // The pin under the pointer (its key), for the preview.
  const [hovered, setHovered] = useState(null)
  // Whether the map is zoomed in enough to spread each park's pins out (see SPREAD_ZOOM).
  const [spread, setSpread] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  // Moving onto another pin switches right away when a preview is already open.
  const hoverPin = (key) => {
    clearTimeout(timer.current)
    if (hovered !== null) setHovered(key)
    else timer.current = setTimeout(() => setHovered(key), OPEN_DELAY)
  }
  const leavePin = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setHovered(null), CLOSE_DELAY)
  }

  // Custom pins (AdvancedMarker) only work on a map with a Map ID, so both are required.
  if (!API_KEY || !MAP_ID) {
    return (
      <p className="map-missing-key">
        Add VITE_GOOGLE_MAPS_API_KEY and VITE_GOOGLE_MAP_ID to client/.env, then restart the client.
      </p>
    )
  }

  const bounds = boundsAround(allGames)
  const camera = bounds ? { defaultBounds: bounds } : { defaultCenter: UCLA, defaultZoom: 14 }

  return (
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
        onClick={() => onSelect(null)}
        // Runs on every camera move, but React skips the re-render when the answer is unchanged.
        onCameraChanged={(event) => setSpread(event.detail.zoom >= SPREAD_ZOOM)}
      >
        {parksFor(games).map((park) => {
          const pinSelected = (pin) =>
            selected?.locationId === park.location.id && selected?.sport === pin.sport
          const hoveredPin = park.pins.find((pin) => pin.key === hovered)
          return (
            <AdvancedMarker
              key={park.location.id}
              position={{ lat: park.location.lat, lng: park.location.lng }}
              title={park.location.name}
              // The park being hovered or selected draws on top of nearby ones.
              zIndex={hoveredPin ? 20 : park.pins.some(pinSelected) ? 10 : 1}
              // Clickable markers keep their clicks from reaching the map, which would deselect.
              // Each pin handles its own click below.
              clickable
            >
              <div className={spread || park.pins.length === 1 ? 'park-pins' : 'park-pins stacked'}>
                {park.pins.map((pin, index) => {
                  const isSelected = pinSelected(pin)
                  const count = pin.games.length
                  return (
                    <div
                      key={pin.key}
                      className="park-pin-wrap"
                      // In a stack, the first pin is on top, unless another is selected or hovered.
                      style={{
                        zIndex: hovered === pin.key ? 100 : isSelected ? 50 : park.pins.length - index,
                      }}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={`${pin.sport} at ${park.location.name}: ${count} game${count === 1 ? '' : 's'}`}
                      onMouseEnter={() => hoverPin(pin.key)}
                      onMouseLeave={leavePin}
                      // Clicking the selected pin again goes back to all games.
                      onClick={() =>
                        onSelect(isSelected ? null : { locationId: park.location.id, sport: pin.sport })
                      }
                      onKeyDown={(event) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        event.currentTarget.click()
                      }}
                    >
                      {hovered === pin.key && <PinPreview pin={pin} />}
                      <ParkPin sport={pin.sport} selected={isSelected} />
                    </div>
                  )
                })}
              </div>
            </AdvancedMarker>
          )
        })}
      </Map>
    </APIProvider>
  )
}

export default GameMap
