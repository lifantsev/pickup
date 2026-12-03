import { useEffect, useId, useRef, useState } from 'react'
import { FaChevronDown } from 'react-icons/fa6'

// A button that opens a small panel of options. Closes on Escape, on a click outside, or when
// keyboard focus moves away. `children` can also be a function that gets a `close` callback, for
// panels with their own Done button.
function FilterDropdown({ label, active, children, className = '' }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => {
      if (!rootRef.current.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <div
      ref={rootRef}
      className={`filter-dropdown ${className}`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        setOpen(false)
        buttonRef.current.focus()
      }}
      onBlur={(event) => {
        // relatedTarget is null for clicks on plain text, which shouldn't close the panel.
        if (event.relatedTarget && !rootRef.current.contains(event.relatedTarget)) setOpen(false)
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={active ? 'filter-button active' : 'filter-button'}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((previous) => !previous)}
      >
        {label}
        <FaChevronDown className={open ? 'filter-chevron open' : 'filter-chevron'} aria-hidden="true" />
      </button>
      <div id={panelId} className="filter-panel" hidden={!open}>
        {typeof children === 'function' ? children(() => setOpen(false)) : children}
      </div>
    </div>
  )
}

export default FilterDropdown
