import { useEffect, useRef } from 'react'
import { FaSearch } from 'react-icons/fa'

// The input keeps its own text while you type and reports it after a short pause, because updating
// the URL on every key can lag behind typing (and Safari limits how often the URL may change).
// `children` (e.g. the calendar and filter buttons) go inside the bar, after the text box.
function SearchBar({ value, onSearch, children }) {
  const inputRef = useRef(null)
  const timerRef = useRef(null)

  // Show outside changes, e.g. "Clear search", but never overwrite text being typed.
  useEffect(() => {
    const input = inputRef.current
    if (document.activeElement !== input) input.value = value
  }, [value])

  useEffect(() => () => clearTimeout(timerRef.current), [])

  const submit = () => {
    clearTimeout(timerRef.current)
    const query = inputRef.current.value.trim()
    if (query !== value) onSearch(query)
  }

  // The delayed call uses the latest render's submit, so it can't undo a filter clicked meanwhile.
  const submitRef = useRef(submit)
  useEffect(() => {
    submitRef.current = submit
  })

  return (
    <form
      className="search-bar"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <FaSearch aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        defaultValue={value}
        onChange={() => {
          clearTimeout(timerRef.current)
          timerRef.current = setTimeout(() => submitRef.current(), 250)
        }}
        onBlur={submit}
        maxLength={100}
        aria-label="Search games"
        placeholder="Search by title, location, sport or skill"
        autoComplete="off"
      />
      {children}
    </form>
  )
}

export default SearchBar
