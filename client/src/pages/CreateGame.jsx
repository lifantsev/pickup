import { useEffect, useRef, useState } from 'react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/style.css'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { SPORTS } from '../sports.js'
import './CreateGame.css'
import TimePicker from '../TimePicker.jsx'
import ComboBox from '../ComboBox.jsx'
import SportIcon from '../SportIcon.jsx'
import NumberStepper from '../NumberStepper.jsx'
import { SKILLS } from '../filterOptions.js' // same list and order as Discover's filters

// Same range the host can later edit a game to: see SPORTS/maxPlayers in server/routes/gameDetails.js.
const MIN_PLAYERS = 2
const MAX_PLAYERS = 30
const ADD_NEW = '__add_new__'
// Minutes
// The lengths a game can have, in minutes, picked from a row of tiles like Skill level.
// Minutes. The last one reads "4+ hr": longer games are saved as 4 hours.
const DURATIONS = [30, 60, 90, 120, 150, 180, 210, 240]

// Validates a new location's address and resolves it to coordinates via Google's Geocoding API.
async function geocodeAddress(address) {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${key}`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Could not verify that address. Please try again.')
  const data = await res.json()
  if (data.status !== 'OK' || !data.results[0]) {
    console.error('Geocoding failed:', data.status, data.error_message, data)
    const reason = data.status === 'ZERO_RESULTS'
      ? 'That doesn’t look like a real address. Try a more specific one.'
      : `Could not verify that address (${data.status}${data.error_message ? `: ${data.error_message}` : ''}).`
    throw new Error(reason)
  }
  const { lat, lng } = data.results[0].geometry.location
  return { lat, lng, formattedAddress: data.results[0].formatted_address }
}

// Reads a typed time such as "6pm", "6:30 PM" or "18:00" as 24-hour { hours, minutes }.
// Returns null when it isn't a time, or when it could mean either morning or evening.
function parseTime(text) {
  const match = /^(\d{1,2})(?::?([0-5]\d))?\s*(?:([ap])\.?m?\.?)?$/i.exec(text.trim())
  if (!match) return null
  const minutes = Number(match[2] ?? 0)
  const half = match[3]?.toLowerCase()
  let hours = Number(match[1])
  if (half) {
    if (hours < 1 || hours > 12) return null
    hours = (hours % 12) + (half === 'p' ? 12 : 0)
  } else if (hours > 23 || (hours > 0 && hours < 13)) {
    return null
  }
  return { hours, minutes }
}

const formatTime = ({ hours, minutes }) =>
  `${String(hours % 12 || 12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`

const formatDate = (date) =>
  date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

// "30 min", "1 hr", "1.5 hr", "4+ hr", for the duration dropdown.
const shortDuration = (mins) =>
  mins < 60 ? `${mins} min` : mins >= 240 ? '4+ hr' : `${mins / 60} hr`

// A row of tiles where one can be picked (radio buttons underneath).
function Tiles({ name, options, value, onChange, className = '', labelledBy }) {
  return (
    <div className={`create-tiles ${className}`} role="radiogroup" aria-labelledby={labelledBy}>
      {options.map((option) => (
        <label key={option.value} className="create-tile">
          <input
            type="radio"
            className="visually-hidden"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {value === option.value && <span aria-hidden="true">✓</span>}
          {option.label}
        </label>
      ))}
    </div>
  )
}

// A label, its control, and the error under it. `children` receives the props for the control.
function Field({ id, label, hideLabel = false, error, className = '', children }) {
  const errorId = `${id}-error`
  return (
    <div className={`create-field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : undefined}>{label}</label>
      {children({
        id,
        className: 'create-input',
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
        'data-invalid': error ? true : undefined,
      })}
      {error && <p id={errorId} className="create-error">{error}</p>}
    </div>
  )
}

// A field showing the chosen day ("Mon, Nov 16") that opens a month calendar.
function DateField({ value, onChange, error }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const [today] = useState(() => new Date())

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  return (
    <div
      ref={rootRef}
      className="create-date"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        setOpen(false)
        rootRef.current.querySelector('button').focus()
      }}
    >
      <Field id="game-date" label="Date" error={error}>
        {(props) => (
          <button
            {...props}
            type="button"
            className={`create-input${value ? '' : ' empty'}`}
            aria-label={`Date: ${value ? formatDate(value) : 'not chosen'}`}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {value ? formatDate(value) : 'Choose a date'}
          </button>
        )}
      </Field>
      {open && (
        <div className="create-calendar date-range-panel" role="dialog" aria-label="Choose a date">
          <DayPicker
            mode="single"
            required
            autoFocus
            selected={value ?? undefined}
            onSelect={(day) => {
              onChange(day)
              setOpen(false)
              rootRef.current.querySelector('button').focus()
            }}
            disabled={{ before: today }}
            startMonth={today}
            defaultMonth={value ?? today}
          />
        </div>
      )}
    </div>
  )
}

// Create game page.
function CreateGame({ games, user }) {
  const navigate = useNavigate()
  const formRef = useRef(null)

  // Only the standard sports, the same ones Discover filters by. Sports typed in with "Other…" on
  // older games aren't listed, so the list stays short.
  const sportOptions = SPORTS.map((name) => ({ value: name, label: name, icon: <SportIcon sport={name} /> }))

  const [sport, setSport] = useState('')
  const [customSport, setCustomSport] = useState('')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [skill, setSkill] = useState('All levels')
  const [date, setDate] = useState(null)
  const [time, setTime] = useState('')
  const [durationMins, setDurationMins] = useState(90)
  const [maxPlayers, setMaxPlayers] = useState('10')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  // Error messages by field name. A field's message goes away when the field changes.
  const [errors, setErrors] = useState({})
  const clearError = (...names) =>
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => !names.includes(name))))

  const [locations, setLocations] = useState([])
  const [locationId, setLocationId] = useState('')
  const selectedLocation = locations.find((l) => String(l.id) === locationId)
  const [newLocationName, setNewLocationName] = useState('')
  const [newLocationAddress, setNewLocationAddress] = useState('')
  const [geocoded, setGeocoded] = useState(null)

  const checkAddress = async () => {
    const value = newLocationAddress.trim()
    if (!value) return
    try {
      const { lat, lng, formattedAddress } = await geocodeAddress(value)
      setNewLocationAddress(formattedAddress)
      setGeocoded({ address: formattedAddress, lat, lng })
      clearError('address')
    } catch (err) {
      setErrors((current) => ({ ...current, address: err.message }))
    }
  }

  useEffect(() => {
    api('GET', '/api/locations')
      .then((rows) => setLocations(rows))
      .catch(() => setError('Couldn’t load the list of locations.'))
  }, [])

  // The start as a Date, or null while the date or time is missing.
  const startsAt = () => {
    const parsed = parseTime(time)
    if (!date || !parsed) return null
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), parsed.hours, parsed.minutes)
  }

  const findErrors = () => {
    const found = {}
    const limit = Number(maxPlayers)
    if (!sport) found.sport = 'Choose a sport.'
    if (sport === ADD_NEW && !customSport.trim()) found.customSport = 'Enter a name for the sport.'
    if (!date) found.date = 'Choose a date.'
    if (!time.trim()) found.time = 'Choose a start time.'
    else if (!parseTime(time)) found.time = 'Choose a start time.'
    else if (date && startsAt() <= new Date()) found.time = 'Enter a time in the future.'
    if (!locationId) found.location = 'Choose a venue from the list.'
    if (locationId === ADD_NEW && !newLocationName.trim()) found.locationName = 'Enter a name for the venue.'
    if (locationId === ADD_NEW && !newLocationAddress.trim()) found.address = 'Enter an address for the venue.'
    if (!Number.isInteger(limit) || limit < MIN_PLAYERS || limit > MAX_PLAYERS)
      found.maxPlayers = `Enter a limit between ${MIN_PLAYERS} and ${MAX_PLAYERS}.`
    if (!title.trim()) found.title = 'Enter a title.'
    return found
  }

  // After a failed submit, move to the first field that needs fixing.
  const focusError = useRef(false)
  useEffect(() => {
    if (!focusError.current) return
    focusError.current = false
    formRef.current?.querySelector('[data-invalid]')?.focus()
  }, [errors])

  const submit = async (event) => {
    event.preventDefault()
    const found = findErrors()
    focusError.current = Object.keys(found).length > 0
    setErrors(found)
    setError(null)
    if (Object.keys(found).length > 0) return

    setBusy(true)
    setError(null)
    try {
      let resolvedLocationId
      if (locationId === ADD_NEW) {
        const trimmedAddress = newLocationAddress.trim()
        const { lat, lng } = geocoded && geocoded.address === trimmedAddress
          ? geocoded
          : await geocodeAddress(trimmedAddress)
        const location = await api('POST', '/api/locations', {
          name: newLocationName.trim(),
          address: trimmedAddress,
          lat,
          lng,
        })
        resolvedLocationId = location.id
      } else {
        resolvedLocationId = Number(locationId)
      }

      const created = await api('POST', '/api/games', {
        sport: sport === ADD_NEW ? customSport.trim() : sport,
        locationId: resolvedLocationId,
        time: startsAt().toISOString(),
        ownerId: user.id,
        skill,
        durationMin: durationMins,
        maxPlayers: Number(maxPlayers),
        title: title.trim(),
        notes: notes.trim(),
      })
      navigate(`/games/${created.id}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="create-page">
      <h1>Create game</h1>

      <form ref={formRef} onSubmit={submit} noValidate>
        <fieldset>
          <legend>Sport</legend>
          <Field id="game-sport" label="Sport" hideLabel error={errors.sport}>
            {(props) => (
              <ComboBox
                {...props}
                value={sport}
                onChange={(value) => {
                  setSport(value)
                  clearError('sport', 'customSport')
                }}
                options={sportOptions}
                extra={{ value: ADD_NEW, label: 'Other…' }}
                placeholder="Choose a sport"
                searchLabel="Search sports"
              />
            )}
          </Field>
          {sport === ADD_NEW && (
            <Field id="game-custom-sport" label="Sport name" error={errors.customSport}>
              {(props) => (
                <input
                  {...props}
                  type="text"
                  value={customSport}
                  onChange={(e) => {
                    setCustomSport(e.target.value)
                    clearError('customSport')
                  }}
                  placeholder="e.g. Lacrosse"
                />
              )}
            </Field>
          )}
        </fieldset>

        <fieldset>
          <legend>When</legend>
          <div className="create-row">
            <DateField
              value={date}
              onChange={(day) => {
                setDate(day)
                clearError('date', 'time')
              }}
              error={errors.date}
            />
            <Field id="game-time" label="Start time" error={errors.time}>
              {(props) => {
                // The picker works in "18:00"; this page keeps the time as "06:00 PM" text.
                const parsed = parseTime(time)
                return (
                  <TimePicker
                    {...props}
                    value={parsed ? `${String(parsed.hours).padStart(2, '0')}:${String(parsed.minutes).padStart(2, '0')}` : ''}
                    onChange={(picked) => {
                      const [hours, minutes] = picked.split(':').map(Number)
                      setTime(formatTime({ hours, minutes }))
                      clearError('time')
                    }}
                    placeholder="Choose a time"
                  />
                )
              }}
            </Field>
          </div>
          <Field id="game-duration" label="Duration" className="create-narrow">
            {(props) => (
              <ComboBox
                {...props}
                value={durationMins}
                onChange={setDurationMins}
                options={DURATIONS.map((mins) => ({ value: mins, label: shortDuration(mins) }))}
                placeholder="Choose a length"
                searchLabel="Duration"
                searchable={false}
              />
            )}
          </Field>
        </fieldset>

        <fieldset>
          <legend>Where</legend>
          <Field id="game-venue" label="Venue" hideLabel error={errors.location}>
            {(props) => (
              <ComboBox
                {...props}
                value={locationId}
                onChange={(value) => {
                  setLocationId(value)
                  clearError('location', 'locationName', 'address')
                }}
                options={locations.map((l) => ({ value: String(l.id), label: l.name, hint: l.address }))}
                extra={{ value: ADD_NEW, label: 'Add a new venue…' }}
                placeholder="Choose a venue"
                searchLabel="Search venues"
              />
            )}
          </Field>
          {selectedLocation && (
            <p className="create-hint">{selectedLocation.address || 'No address listed for this venue.'}</p>
          )}
          {locationId === ADD_NEW && (
            <div className="create-row">
              <Field id="game-venue-name" label="Venue name" error={errors.locationName}>
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    value={newLocationName}
                    onChange={(e) => {
                      setNewLocationName(e.target.value)
                      clearError('locationName')
                    }}
                    placeholder="e.g. Drake Stadium fields"
                  />
                )}
              </Field>
              <Field id="game-venue-address" label="Address" error={errors.address}>
                {(props) => (
                  <input
                    {...props}
                    type="text"
                    value={newLocationAddress}
                    onChange={(e) => {
                      setNewLocationAddress(e.target.value)
                      setGeocoded(null)
                      clearError('address')
                    }}
                    onBlur={checkAddress}
                    placeholder="e.g. 301 Westwood Plaza"
                  />
                )}
              </Field>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>Players</legend>
          <div className="create-field" role="group" aria-labelledby="game-skill-label">
            <span id="game-skill-label">Skill level</span>
            <Tiles
              name="skill"
              options={SKILLS.map((name) => ({ value: name, label: name }))}
              value={skill}
              onChange={setSkill}
            />
          </div>
          <Field id="game-limit" label="Player limit" error={errors.maxPlayers} className="create-narrow">
            {(props) => (
              <NumberStepper
                {...props}
                min={MIN_PLAYERS}
                max={MAX_PLAYERS}
                value={maxPlayers}
                onChange={(text) => {
                  setMaxPlayers(text)
                  clearError('maxPlayers')
                }}
              />
            )}
          </Field>
        </fieldset>

        <fieldset>
          <legend>Details</legend>
          <Field id="game-title" label="Title" error={errors.title}>
            {(props) => (
              <input
                {...props}
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  clearError('title')
                }}
                placeholder="Give your game a name"
              />
            )}
          </Field>
          <Field id="game-description" label="Description">
            {(props) => (
              <textarea
                {...props}
                rows={3}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Anything players should know"
              />
            )}
          </Field>
        </fieldset>

        {error && <p role="alert" className="state-message bad">{error}</p>}

        <div className="create-actions">
          <button type="submit" className="btn btn-red" disabled={busy}>
            {busy ? 'Creating…' : 'Create game'}
          </button>
          <Link to="/discover" className="btn btn-outline">Cancel</Link>
        </div>
      </form>
    </main>
  )
}

export default CreateGame
