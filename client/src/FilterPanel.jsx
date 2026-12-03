import { FaSliders } from 'react-icons/fa6'
import FilterDropdown from './FilterDropdown.jsx'
import SportIcon from './SportIcon.jsx'
import { RADII_MI, SKILLS } from './filterOptions.js'
import { OTHER_SPORT, SPORTS } from './sports.js'

// A row of on/off chips. `selected(option)` says whether one is on; `onPick(option)` flips it.
function Chips({ legend, options, selected, onPick, render = (option) => option, disabled = false }) {
  return (
    <fieldset className="chip-group" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="chips">
        {options.map((option) => (
          <button
            key={String(option)}
            type="button"
            className={selected(option) ? 'chip on' : 'chip'}
            aria-pressed={selected(option)}
            onClick={() => onPick(option)}
          >
            {render(option)}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

// The Filters button next to the search bar and its panel: sport, skill, distance and
// "joinable only". The filters themselves live in the URL (Discover.jsx), so this only shows
// them and reports clicks. `resultCount` is how many games the current filters leave.
function FilterPanel({
  sportFilter, toggleSport, skillFilter, toggleSkill, radius, setRadius, hasLocation,
  onlyJoinable, onToggleJoinable, onClear, resultCount,
}) {
  const activeCount = sportFilter.size + skillFilter.size + (radius !== null ? 1 : 0) + (onlyJoinable ? 1 : 0)

  return (
    <FilterDropdown
      className="filters"
      active={activeCount > 0}
      label={
        <>
          <FaSliders aria-hidden="true" />
          <span className="visually-hidden">Filters</span>
          {activeCount > 0 && <span className="filters-count">{activeCount}</span>}
        </>
      }
    >
      {(close) => (
        <div className="filters-body">
          <Chips
            legend="Sport"
            options={[...SPORTS, OTHER_SPORT]}
            selected={(sport) => sportFilter.has(sport)}
            onPick={toggleSport}
            render={(sport) => (
              <>
                <SportIcon sport={sport} />
                {sport}
              </>
            )}
          />
          <Chips
            legend="Skill"
            options={SKILLS}
            selected={(skill) => skillFilter.has(skill)}
            onPick={toggleSkill}
          />
          <Chips
            legend="Distance"
            options={[null, ...RADII_MI]}
            selected={(miles) => radius === miles}
            onPick={setRadius}
            render={(miles) => (miles === null ? 'Any' : `${miles} mi`)}
            disabled={!hasLocation}
          />
          {!hasLocation && <p className="filter-hint">Turn on location in your browser to filter by distance.</p>}

          <label className="switch-row">
            <span>Only games with open spots</span>
            <input type="checkbox" role="switch" checked={onlyJoinable} onChange={onToggleJoinable} />
            <span className="switch" aria-hidden="true" />
          </label>

          {/* Always here, so nothing moves when the first filter is turned on. */}
          <div className="filters-footer">
            <button type="button" className="filters-clear" onClick={onClear} disabled={activeCount === 0}>
              Clear all
            </button>
            <button type="button" className="filters-done" onClick={close}>
              Show {resultCount} game{resultCount === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}
    </FilterDropdown>
  )
}

export default FilterPanel
