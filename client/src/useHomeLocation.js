import { useState } from 'react'
import { homeFromBrowser, homeFromText } from './homeLocation.js'

// The state behind HomeLocationField. `home` is the place found so far, or null.
export function useHomeLocation(initial = null) {
  const [home, setHome] = useState(initial)
  const [text, setText] = useState(initial?.label ?? '')
  const [error, setError] = useState('')
  const [locating, setLocating] = useState(false)

  function choose(found) {
    setHome(found)
    setText(found?.label ?? '')
    setError('')
  }

  async function locate() {
    setLocating(true)
    setError('')
    try {
      choose(await homeFromBrowser())
    } catch (err) {
      setError(err.message)
    } finally {
      setLocating(false)
    }
  }

  // Looks up what was typed. Resolves to the home (null when the field is empty), or to
  // undefined when it couldn't be found, with `error` saying why.
  async function resolve() {
    const typed = text.trim()
    if (!typed) return null
    if (home && typed === home.label) return home
    try {
      const found = await homeFromText(typed)
      choose(found)
      return found
    } catch (err) {
      setError(err.message)
      return undefined
    }
  }

  return {
    text,
    error,
    locating,
    choose,
    locate,
    resolve,
    type: (value) => {
      setText(value)
      setError('')
    },
  }
}
