import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FaChevronDown, FaMagnifyingGlass } from 'react-icons/fa6'

// A dropdown with a search box, in the same style as the start time list (TimePicker.jsx).
// Used by Create Game for Sport and Venue.
//
// `options` are { value, label, icon?, hint? }: `hint` is a smaller second line (a venue's
// address) and is searched too. `extra` is one more option that always stays at the bottom,
// whatever is typed (like "Other…" or "Add a new venue…"). `value` is the chosen option's value,
// or '' for none. `searchable={false}` leaves out the search box, for short lists like a game's
// duration. Any other props (id, aria-invalid…) go on the field.
function ComboBox({
  value, onChange, options, extra, placeholder, searchLabel, searchable = true, className = '', ...fieldProps
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const searchRef = useRef(null)
  const listRef = useRef(null)

  const chosen = [...options, extra].find((option) => option && option.value === value)
  const words = query.trim().toLowerCase()
  const shown = words
    ? options.filter((option) => `${option.label} ${option.hint ?? ''}`.toLowerCase().includes(words))
    : options
  const all = extra ? [...shown, extra] : shown

  // Close on a click outside.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => {
      if (!rootRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // When it opens: an empty search box with the cursor in it, and the chosen option in view.
  useLayoutEffect(() => {
    if (!open) return
    const current = listRef.current?.querySelector('[aria-selected="true"]')
    if (current) listRef.current.scrollTop = current.offsetTop - 8
    if (searchable) searchRef.current?.focus()
    else (current ?? listRef.current?.querySelector('[role="option"]'))?.focus({ preventScroll: true })
  }, [open])

  const close = () => {
    setOpen(false)
    setQuery('')
    rootRef.current.querySelector('button').focus()
  }

  const pick = (option) => {
    onChange(option.value)
    close()
  }

  // Up and down move between the search box and the options.
  const onKeyDown = (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      close()
      return
    }
    if (!open || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    event.preventDefault()
    const items = [searchRef.current, ...listRef.current.querySelectorAll('[role="option"]')].filter(Boolean)
    const at = items.indexOf(document.activeElement)
    const next = Math.min(items.length - 1, Math.max(0, at + (event.key === 'ArrowDown' ? 1 : -1)))
    items[next]?.focus()
  }

  return (
    <div ref={rootRef} className="time-picker combo" onKeyDown={onKeyDown}>
      <button
        type="button"
        className={`${className} time-picker-field combo-field${chosen ? '' : ' empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        {...fieldProps}
      >
        {chosen?.icon}
        <span className="combo-value">{chosen ? chosen.label : placeholder}</span>
        <FaChevronDown aria-hidden="true" className="combo-chevron" />
      </button>
      {open && (
        <div className="combo-panel">
          {searchable && <label className="combo-search">
            <FaMagnifyingGlass aria-hidden="true" />
            <span className="visually-hidden">{searchLabel}</span>
            <input
              ref={searchRef}
              type="search"
              value={query}
              placeholder={searchLabel}
              onChange={(event) => setQuery(event.target.value)}
              // Enter picks the first match, so typing "bask" + Enter chooses Basketball.
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  if (all[0]) pick(all[0])
                }
              }}
            />
          </label>}
          <ul ref={listRef} className="combo-list" role="listbox" aria-label={searchLabel}>
            {shown.length === 0 && <li className="combo-none">No matches</li>}
            {all.map((option) => (
              <li key={option.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  className={`time-picker-option combo-option${option.value === value ? ' on' : ''}${option === extra ? ' combo-extra' : ''}`}
                  onClick={() => pick(option)}
                >
                  {option.icon}
                  <span>
                    {option.label}
                    {option.hint && <span className="combo-hint">{option.hint}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default ComboBox
