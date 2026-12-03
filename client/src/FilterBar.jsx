import FilterDropdown from './FilterDropdown.jsx'
import { RADII_MI, SKILLS } from './filterOptions.js'
import { SPORTS } from './sports.js'

// "Sport", "Tennis" or "3 sports", depending on how many are selected.
const summary = (selected, empty, plural) =>
  selected.size === 0 ? empty : selected.size === 1 ? [...selected][0] : `${selected.size} ${plural}`

function Checklist({ legend, options, selected, onToggle }) {
  return (
    <fieldset className="filter-options">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="checkbox" checked={selected.has(option)} onChange={() => onToggle(option)} />
          {option}
        </label>
      ))}
    </fieldset>
  )
}

function FilterBar({
  sportFilter, toggleSport, skillFilter, toggleSkill, radius, setRadius, hasLocation, onlyJoinable, onToggleJoinable, onClear,
}) {
  const radiusActive = radius !== null && hasLocation
  const anyActive = sportFilter.size > 0 || skillFilter.size > 0 || radius !== null || onlyJoinable

  return (
    <div className="filter-bar" role="group" aria-label="Filters">
      <FilterDropdown label={summary(sportFilter, 'Sport', 'sports')} active={sportFilter.size > 0}>
        <Checklist legend="Sport" options={SPORTS} selected={sportFilter} onToggle={toggleSport} />
      </FilterDropdown>

      <FilterDropdown label={summary(skillFilter, 'Skill', 'levels')} active={skillFilter.size > 0}>
        <Checklist legend="Skill level" options={SKILLS} selected={skillFilter} onToggle={toggleSkill} />
      </FilterDropdown>

      <FilterDropdown label={radiusActive ? `Within ${radius} mi` : 'Distance'} active={radiusActive}>
        <fieldset className="filter-options" disabled={!hasLocation}>
          <legend>Distance</legend>
          {!hasLocation && <p className="filter-hint">Allow location in your browser to filter by distance.</p>}
          {[null, ...RADII_MI].map((miles) => (
            <label key={miles ?? 'any'}>
              <input type="radio" name="radius" checked={radius === miles} onChange={() => setRadius(miles)} />
              {miles === null ? 'Any distance' : `Within ${miles} mi`}
            </label>
          ))}
        </fieldset>
      </FilterDropdown>

      <button
        type="button"
        className={onlyJoinable ? 'filter-button active' : 'filter-button'}
        aria-pressed={onlyJoinable}
        onClick={onToggleJoinable}
      >
        <span className="filter-dot" aria-hidden="true" />
        Joinable
      </button>

      {anyActive && <button type="button" className="filter-button filter-clear" onClick={onClear}>Clear</button>}
    </div>
  )
}

export default FilterBar
