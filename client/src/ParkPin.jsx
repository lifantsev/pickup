import SportIcon from './SportIcon.jsx'
import './GameMap.css'

// The map pin for a sport at a park: a light blue dewdrop with the sport's icon, navy when
// selected. Shared by the Discover map and the map on a game's page so they always match.
function ParkPin({ sport, selected = false }) {
  return (
    <div className={selected ? 'park-pin selected' : 'park-pin'}>
      <span className="park-pin-icon">
        <SportIcon sport={sport} />
      </span>
    </div>
  )
}

export default ParkPin
