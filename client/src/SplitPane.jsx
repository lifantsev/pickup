import { useLayoutEffect, useRef, useState } from 'react'

const STORAGE_KEY = 'discover-list-width'
const KEY_STEP = 24 // px the arrow keys move the divider

// Storage can be blocked (private windows, some settings), so both helpers ignore failures.
function readWidth() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY))
    return saved > 0 ? saved : null
  } catch {
    return null
  }
}

function saveWidth(width) {
  try {
    if (width === null) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, String(Math.round(width)))
  } catch {
    // Not saved; the width still applies until the page reloads.
  }
}

// Two side-by-side panels filling the window below the menu bar, with a divider you drag to
// resize them. `width` is the left panel's width in px, or null for the default (CSS decides).
// CSS also keeps it between a minimum and the window width, so it can't hide either side.
function SplitPane({ left, right, className = '' }) {
  const rootRef = useRef(null)
  const [width, setWidth] = useState(readWidth)
  const [dragging, setDragging] = useState(false)
  const [top, setTop] = useState(0)

  // The page is drawn zoomed out (see --ui-scale in index.css), but the pointer and
  // getBoundingClientRect work in screen pixels, so screen pixels are divided by this to get
  // the CSS pixels the styles use. currentCSSZoom is 1 in browsers that don't support it.
  const zoom = () => rootRef.current.currentCSSZoom ?? 1

  // Fill the window from wherever the panes start (just under the menu bar) to the bottom.
  useLayoutEffect(() => {
    const measure = () => setTop((rootRef.current.getBoundingClientRect().top + window.scrollY) / zoom())
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  // The width the left panel actually has right now (after CSS limits it).
  const currentWidth = () => rootRef.current.firstElementChild.getBoundingClientRect().width / zoom()

  const widthAt = (clientX) => (clientX - rootRef.current.getBoundingClientRect().left) / zoom()

  const onPointerDown = (event) => {
    event.preventDefault() // no text selection while dragging
    // Capture keeps the moves coming even when the pointer goes over the map.
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  const onPointerMove = (event) => {
    if (dragging) setWidth(widthAt(event.clientX))
  }

  const onPointerUp = () => {
    if (!dragging) return
    setDragging(false)
    const finalWidth = currentWidth()
    setWidth(finalWidth)
    saveWidth(finalWidth)
  }

  const onKeyDown = (event) => {
    const step = { ArrowLeft: -KEY_STEP, ArrowRight: KEY_STEP }[event.key]
    if (!step) return
    event.preventDefault()
    const next = currentWidth() + step
    setWidth(next)
    saveWidth(next)
  }

  const reset = () => {
    setWidth(null)
    saveWidth(null)
  }

  return (
    <div
      ref={rootRef}
      className={`split-pane${dragging ? ' dragging' : ''} ${className}`}
      style={{
        '--split-top': `${top}px`,
        ...(width !== null && { '--split-left': `${width}px` }),
      }}
    >
      <div className="split-left">{left}</div>
      <div
        className="split-divider"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize the list and the map"
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onDoubleClick={reset}
      />
      <div className="split-right">{right}</div>
    </div>
  )
}

export default SplitPane
