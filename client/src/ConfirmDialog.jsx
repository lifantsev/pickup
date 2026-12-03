import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// An "are you sure?" pop-up in the Discover cards' style: a title in the card font, a short
// explanation, and two buttons shaped like JOIN / DETAILS. Rendered into <body> so a card around
// it can't clip or move it. Escape, a click outside, or `cancelText` closes it without acting.
function ConfirmDialog({ title, children, confirmText, cancelText = 'Cancel', onConfirm, onCancel }) {
  const cancelRef = useRef(null)
  // The latest onCancel, so the Escape listener below can be set up once.
  const cancelLatest = useRef(onCancel)
  useEffect(() => {
    cancelLatest.current = onCancel
  })

  // Once, when it opens: the safe choice gets focus (so Enter doesn't confirm by accident), and
  // Escape closes it.
  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (event) => event.key === 'Escape' && cancelLatest.current()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return createPortal(
    <div className="confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
      <div className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title" className="confirm-title">{title}</h2>
        <p className="confirm-text">{children}</p>
        <div className="confirm-actions">
          <button ref={cancelRef} type="button" className="btn btn-outline confirm-cancel" onClick={onCancel}>
            {cancelText}
          </button>
          <button type="button" className="btn btn-red confirm-ok" onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

export default ConfirmDialog
