import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'
import { FaCalendarAlt } from 'react-icons/fa'
import FilterDropdown from './FilterDropdown.jsx'
import TimePicker from './TimePicker.jsx'

// A date and time picker that matches the Discover calendar: a button showing the day opens the
// same month view (react-day-picker), and a TimePicker picks the time in 15-minute steps.
// `value` and `onChange` use the <input type="datetime-local"> format, "2026-12-04T22:00", so it
// can replace one of those directly.

const pad = (n) => String(n).padStart(2, '0')
const dayString = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

function DateTimeField({ value, onChange, label = 'Start' }) {
  const [day = '', time = ''] = value.split('T')
  const [year, month, date] = day.split('-').map(Number)
  const selected = day ? new Date(year, month - 1, date) : undefined

  return (
    <div className="datetime-field">
      <FilterDropdown
        className="datetime-day"
        label={
          <>
            <FaCalendarAlt aria-hidden="true" />
            {selected
              ? selected.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
              : 'Pick a day'}
            <span className="visually-hidden">{label} day</span>
          </>
        }
      >
        {(close) => (
          <div className="date-range-panel">
            <DayPicker
              mode="single"
              selected={selected}
              onSelect={(picked) => {
                if (!picked) return
                onChange(`${dayString(picked)}T${time || '18:00'}`)
                close()
              }}
              disabled={{ before: new Date() }}
              defaultMonth={selected}
              showOutsideDays
            />
          </div>
        )}
      </FilterDropdown>
      <TimePicker
        className="datetime-time"
        aria-label={`${label} time`}
        value={time}
        onChange={(picked) => onChange(`${day || dayString(new Date())}T${picked}`)}
      />
    </div>
  )
}

export default DateTimeField
