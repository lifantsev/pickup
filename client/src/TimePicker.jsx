import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FaRegClock } from 'react-icons/fa'

// Pick a time from a list instead of typing one: the field opens a short scrolling list in
// 15-minute steps, already scrolled to the current choice. Used by Create Game and by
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

function TimePicker({ value, onChange, className = '', placeholder = 'Pick a time', scrollTo = '18:00', ...fieldProps }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const listRef = useRef(null)
  // Keep an odd time like 10:07 in the list, so opening it never changes the time by itself.
  const times = value && !TIMES.includes(value) ? [...TIMES, value].sort() : TIMES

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
    listRef.current?.querySelector('[aria-selected="true"]')?.focus({ preventScroll: true })
  }, [open, value, scrollTo])

  const pick = (time) => {
    onChange(time)
    setOpen(false)
    rootRef.current.querySelector('button').focus()
  }

  return (
    <div
      ref={rootRef}
      className="time-picker"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          rootRef.current.querySelector('button').focus()
        }
      }}
    >
      <button
        type="button"
        className={`${className} time-picker-field${value ? '' : ' empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
        {...fieldProps}
      >
        <FaRegClock aria-hidden="true" />
        {value ? timeLabel(value) : placeholder}
      </button>
      {open && (
        <ul ref={listRef} className="time-picker-list" role="listbox" aria-label="Start time">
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
      )}
    </div>
  )
}

export default TimePicker
