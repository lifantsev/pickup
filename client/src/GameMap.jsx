import { APIProvider, AdvancedMarker, Map } from '@vis.gl/react-google-maps'
import { FaBasketballBall, FaFutbol, FaVolleyballBall } from 'react-icons/fa'
import { FaLocationPin } from 'react-icons/fa6'
import './GameMap.css'

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID

// Where the map centers when there are no parks to fit around.
const UCLA = { lat: 34.0689, lng: -118.4452 }

const SPORT_ICONS = {
  basketball: FaBasketballBall,
  soccer: FaFutbol,
  'beach volleyball': FaVolleyballBall,
}
// Sports without their own icon get a plain location pin.
const iconFor = (sport) => SPORT_ICONS[sport.toLowerCase()] ?? FaLocationPin

// Pins at the same park are spread this far apart (px) so they don't cover each other.
const PIN_SPACING = 44

// Only games with a park that has coordinates can go on the map.
const placed = (game) => game.location?.lat != null && game.location?.lng != null

// One pin per sport per park: { key, location, sport, count, offset }.
function pinsFor(games) {
  const groups = new globalThis.Map()
  for (const game of games.filter(placed)) {
    const key = `${game.location.id}:${game.sport}`
    const group = groups.get(key) ?? { key, location: game.location, sport: game.sport, count: 0 }
    group.count += 1
    groups.set(key, group)
  }
  const pins = [...groups.values()]
  // Center the pins of each park around its spot: 2 pins sit at -22px and +22px.
  for (const pin of pins) {
    const atPark = pins.filter((p) => p.location.id === pin.location.id)
    const index = atPark.indexOf(pin)
    pin.offset = (index - (atPark.length - 1) / 2) * PIN_SPACING
  }
  return pins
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

// The Discover map. `games` are the ones that pass Discover's filters; `allGames` only sets
// the first view. `selected` is { locationId, sport } or null, and `onSelect` changes it.
function GameMap({ games, allGames, selected, onSelect }) {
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
      >
        {pinsFor(games).map((pin) => {
          const isSelected =
            selected?.locationId === pin.location.id && selected?.sport === pin.sport
          const Icon = iconFor(pin.sport)
          return (
            <AdvancedMarker
              key={pin.key}
              position={{ lat: pin.location.lat, lng: pin.location.lng }}
              title={`${pin.sport} at ${pin.location.name}: ${pin.count} game${pin.count === 1 ? '' : 's'}`}
              // The selected pin draws on top of nearby ones.
              zIndex={isSelected ? 10 : 1}
              // Clicking the selected pin again goes back to all games.
              onClick={() =>
                onSelect(isSelected ? null : { locationId: pin.location.id, sport: pin.sport })
              }
            >
              <div
                className={isSelected ? 'park-pin selected' : 'park-pin'}
                style={{ '--offset': `${pin.offset}px` }}
              >
                <span className="park-pin-icon">
                  <Icon aria-hidden="true" />
                  {pin.count > 1 && <span className="park-pin-count">{pin.count}</span>}
                </span>
              </div>
            </AdvancedMarker>
          )
        })}
      </Map>
    </APIProvider>
  )
}

export default GameMap
