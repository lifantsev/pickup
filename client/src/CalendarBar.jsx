import { useRef } from 'react'
import { FaCalendarAlt } from 'react-icons/fa'

// "2026-12-20" for a date input (local day, not UTC).
const inputValue = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

function CalendarBar ({dateFilter, toggleDateFilter, dates, showAll, onShowAll, pickedDate, onPickDate}){
    const pickerRef = useRef(null)
    // A date picked from the calendar button that isn't one of the seven days in the strip.
    const pickedOutsideStrip =
      pickedDate && !dates.some((date) => date.toDateString() === pickedDate.toDateString())

    // Opens the browser's own date picker. showPicker() is the modern way; older browsers
    // just focus the input.
    const openPicker = () => {
      const input = pickerRef.current
      if (typeof input.showPicker === 'function') input.showPicker()
      else input.focus()
    }

    return (
        <div className = 'calendar-bar'>
          <button
            type="button"
            className={showAll ? 'calendar-button active' : 'calendar-button'}
            aria-pressed={showAll}
            onClick={onShowAll}>
                <span>All</span>
                <span>Games</span>
          </button>
          {dates.map((date) => (
            <button
            key={date.toDateString()}
            className= {!showAll && dateFilter === date.toDateString()? "calendar-button active": "calendar-button"}
            onClick={() => toggleDateFilter(date)}>
                <span>
                    {date.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span>
                    {date.getDate()}
                </span>

            </button>
          ))}

          {onPickDate && (
            <div className="calendar-pick">
              <button
                type="button"
                className={pickedOutsideStrip ? 'calendar-button active' : 'calendar-button'}
                aria-label="Pick another date"
                onClick={openPicker}>
                  {pickedOutsideStrip ? (
                    <>
                      <span>{pickedDate.toLocaleDateString('en-US', { month: 'short' })}</span>
                      <span>{pickedDate.getDate()}</span>
                    </>
                  ) : (
                    <FaCalendarAlt aria-hidden="true" />
                  )}
              </button>
              {/* Hidden; the button above opens its picker. Past days can't be picked. */}
              <input
                ref={pickerRef}
                className="calendar-pick-input"
                type="date"
                tabIndex={-1}
                aria-hidden="true"
                min={inputValue(dates[0])}
                value={pickedDate ? inputValue(pickedDate) : ''}
                onChange={(event) => onPickDate(event.target.value)}
              />
            </div>
          )}

        </div>
    )
}

export default CalendarBar
