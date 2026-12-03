import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FaRegClock } from 'react-icons/fa'
import { FaMagnifyingGlass } from 'react-icons/fa6'

// Pick a time from a list instead of typing one: the field opens a short scrolling list in
// 15-minute steps, already scrolled to the current choice, with a search box on top ("7:30",
// "730", "7pm") that narrows the list. Same look as the Sport and Venue dropdowns (ComboBox.jsx). Used by Create Game and by
// DateTimeField (editing a game).
//
// `value` and `onChange` use 24-hour "HH:mm" ("18:00"), or '' for none. `className` styles the
// field like the page's other inputs; any other props (id, aria-invalid…) go on the field too.

const pad = (n) => String(n).padStart(2, '0')

// Every 15 minutes of the day: "00:00", "00:15", … "23:45".
const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`)

// "18:00" -> "6:00 PM"
export const timeLabel = (time) => {
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

// What the search compares: "6:30 PM" -> "6:30pm" and "630pm", so "6:30", "630", "6:30 pm" and
// "630p" all find it. A whole hour also matches "6pm".
const squash = (text) => text.toLowerCase().replace(/\s+/g, '')
const matchesTime = (time, query) => {
  const q = squash(query)
  if (!q) return true
  const label = squash(timeLabel(time))
  return label.includes(q) || label.replace(':', '').includes(q) || label.replace(':00', '').startsWith(q)
}

function TimePicker({ value, onChange, className = '', placeholder = 'Pick a time', scrollTo = '18:00', ...fieldProps }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const listRef = useRef(null)
  // Keep an odd time like 10:07 in the list, so opening it never changes the time by itself.
  const allTimes = value && !TIMES.includes(value) ? [...TIMES, value].sort() : TIMES
  const times = allTimes.filter((time) => matchesTime(time, query))

  // Close on a click outside.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => {
      if (!rootRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // When it opens, show the current time (or the evening, when none is picked) near the top.
  useLayoutEffect(() => {
    if (!open) return
    const target = listRef.current?.querySelector(`[data-time="${value || scrollTo}"]`)
    if (target) listRef.current.scrollTop = target.offsetTop - 8
    searchRef.current?.focus()
  }, [open, value, scrollTo])

  const close = () => {
    setOpen(false)
    setQuery('')
    rootRef.current.querySelector('button').focus()
  }

  const pick = (time) => {
    onChange(time)
    close()
  }

  return (
    <div
      ref={rootRef}
      className="time-picker"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          close()
          return
        }
        // Up and down move between the search box and the times.
        if (!open || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
        event.preventDefault()
        const items = [searchRef.current, ...listRef.current.querySelectorAll('[role="option"]')]
        const at = items.indexOf(document.activeElement)
        items[Math.min(items.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus()
      }}
    >
      <button
        type="button"
        className={`${className} time-picker-field${value ? '' : ' empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        {...fieldProps}
      >
        <FaRegClock aria-hidden="true" />
        {value ? timeLabel(value) : placeholder}
      </button>
      {open && (
        <div className="combo-panel">
          <label className="combo-search">
            <FaMagnifyingGlass aria-hidden="true" />
            <span className="visually-hidden">Search times</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder="Search times, e.g. 7:30"
              onChange={(event) => setQuery(event.target.value)}
              // Enter picks the first match.
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  if (times[0]) pick(times[0])
                }
              }}
            />
          </label>
        <ul ref={listRef} className="combo-list" role="listbox" aria-label="Start time">
          {times.length === 0 && <li className="combo-none">No matching times</li>}
          {times.map((time) => (
            <li key={time}>
              <button
                type="button"
                role="option"
                aria-selected={time === value}
                data-time={time}
                className={time === value ? 'time-picker-option on' : 'time-picker-option'}
                onClick={() => pick(time)}
              >
                {timeLabel(time)}
              </button>
            </li>
          ))}
        </ul>
        </div>
      )}
    </div>
  )
}

export default TimePicker
