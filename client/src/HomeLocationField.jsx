import { FaLocationArrow } from 'react-icons/fa6'
import './HomeLocationField.css'

// A place to type a home location, or fill it in from the browser. `state` is from useHomeLocation.
function HomeLocationField({ id, state, label }) {
  const { text, error, locating, type, locate } = state
  return (
    <div className="home-field">
      <div className="home-field-row">
        <input
          id={id}
          type="text"
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`}
          value={text}
          disabled={locating}
          onChange={(event) => type(event.target.value)}
          placeholder="City or neighborhood"
        />
        <button type="button" onClick={() => void locate()} disabled={locating}>
          <FaLocationArrow aria-hidden="true" />
          {locating ? 'Locating…' : 'Use my location'}
        </button>
      </div>
      {error && <p id={`${id}-error`} className="home-field-error" role="alert">{error}</p>}
      <p id={`${id}-hint`} className="home-field-hint">
        Other players see only the area, never your address.
      </p>
    </div>
  )
}

export default HomeLocationField
