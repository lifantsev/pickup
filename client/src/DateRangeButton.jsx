import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'
import { FaCalendarAlt } from 'react-icons/fa'
import { FaXmark } from 'react-icons/fa6'
import FilterDropdown from './FilterDropdown.jsx'

const monthDay = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// "Dec 16", "Dec 3–10" or "Nov 28 – Dec 3".
function rangeLabel(from, to) {
  if (from.toDateString() === to.toDateString()) return monthDay(from)
  if (from.getMonth() === to.getMonth()) return `${monthDay(from)}–${to.getDate()}`
  return `${monthDay(from)} – ${monthDay(to)}`
}

// The calendar button in the search bar. It opens a month view where you click one day, or a
// first and last day for a range (react-day-picker's "range" mode). `from`/`to` are the current
// choice (Dates) or null; `showsChoice` says whether the button shows it ("Dec 9–15") with an ✕.
// Every click applies right away.
function DateRangeButton({ from, to, showsChoice, minDate, onChange, onClear }) {
  const selected = from ? { from, to } : undefined

  return (
    <div className="date-range">
      <FilterDropdown
        className={showsChoice ? 'date-range-dropdown chosen' : 'date-range-dropdown'}
        active={showsChoice}
        label={
          showsChoice ? (
            <span className="date-range-label">{rangeLabel(from, to)}</span>
          ) : (
            <>
              <FaCalendarAlt aria-hidden="true" />
              <span className="visually-hidden">Pick dates</span>
            </>
          )
        }
      >
        {(close) => (
          <div className="date-range-panel">
            <DayPicker
              mode="range"
              selected={selected}
              // A first click picks one day; a second click picks the end of a range.
              onSelect={(range) => {
                if (!range?.from) onClear()
                else onChange(range.from, range.to ?? range.from)
              }}
              disabled={{ before: minDate }}
              startMonth={minDate}
              defaultMonth={from ?? minDate}
              showOutsideDays
            />
            <div className="filters-footer">
              <button type="button" className="filters-clear" onClick={onClear} disabled={!from}>
                Clear
              </button>
              <button type="button" className="filters-done" onClick={close}>
                Done
              </button>
            </div>
          </div>
        )}
      </FilterDropdown>
      {showsChoice && (
        <button type="button" className="date-range-clear" aria-label="Show all dates" onClick={onClear}>
          <FaXmark aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export default DateRangeButton
