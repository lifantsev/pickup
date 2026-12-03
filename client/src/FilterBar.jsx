import { SPORTS } from './sports.js'

function FilterBar({ sportFilter, toggleSport, onlyJoinable, onToggleJoinable }) {
  return (
    <div className="filter-button-container">
      <button
        type="button"
        onClick={onToggleJoinable}
        aria-pressed={onlyJoinable}
        className={onlyJoinable ? 'filter-button active' : 'filter-button'}
      >
        Only Joinable Games
      </button>

      {SPORTS.map((sport) => (
        <button
          key={sport}
          type="button"
          onClick={() => toggleSport(sport)}
          aria-pressed={sportFilter.has(sport)}
          className={sportFilter.has(sport) ? 'filter-button active' : 'filter-button'}
        >
          {sport}
        </button>
      ))}
    </div>
  )
}

export default FilterBar
