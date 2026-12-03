import { FaChevronDown, FaChevronUp } from 'react-icons/fa6'

// A number box with up and down arrow buttons beside it, like a game's player limit. Typing still
// works; the arrows add or take away one and stay between `min` and `max`. `value` is the box's
// text (so a half-typed number is allowed), and `onChange` gets the new text. Any other props
// (id, aria-invalid…) go on the input.
function NumberStepper({ value, onChange, min, max, className = '', ...inputProps }) {
  const current = Number.parseInt(value, 10)
  const step = (by) => {
    const start = Number.isNaN(current) ? min : current
    onChange(String(Math.min(max, Math.max(min, start + by))))
  }

  return (
    <div className="stepper">
      <input
        {...inputProps}
        className={className}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // The keyboard's arrow keys step too.
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp') { event.preventDefault(); step(1) }
          if (event.key === 'ArrowDown') { event.preventDefault(); step(-1) }
        }}
      />
      <div className="stepper-buttons">
        <button type="button" aria-label="One more" onClick={() => step(1)} disabled={current >= max}>
          <FaChevronUp aria-hidden="true" />
        </button>
        <button type="button" aria-label="One fewer" onClick={() => step(-1)} disabled={current <= min}>
          <FaChevronDown aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export default NumberStepper
