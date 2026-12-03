import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { SPORTS } from '../sports.js'

const SKILLS = ['All levels', 'Beginner', 'Intermediate', 'Advanced']
const ADD_NEW = '__add_new__'
const DURATION_STEP = 15
const DURATION_MAX_HR = 9
const DURATION_MAX = DURATION_MAX_HR * 60 + 45
// Same range the host can later edit a game to: see SPORTS/maxPlayers in server/routes/gameDetails.js.
const MIN_PLAYERS = 2
const MAX_PLAYERS = 30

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

const font = "'Schibsted Grotesk', system-ui, sans-serif"
const labelStyle = { display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--muted)' }
const inputStyle = {
  height: 44,
  padding: '0 14px',
  borderRadius: 'var(--radius-input)',
  border: '1px solid var(--input-border)',
  background: 'var(--surface)',
  color: 'var(--ink)',
  font: `400 15px ${font}`,
}

// Create game page.
function CreateGame({ games, user }) {
  const navigate = useNavigate()
  // The same sports Discover filters by, in the same order, so the two pages agree. Anything a
  // game already uses that isn't on that list is kept at the end, so older games stay pickable.
  // Matching ignores case, so "pickleball" doesn't appear next to "Pickleball".
  const sportOptions = useMemo(() => {
    const seen = new Set(SPORTS.map((s) => s.toLowerCase()))
    const extras = []
    for (const game of games ?? []) {
      const name = typeof game.sport === 'string' ? game.sport.trim() : ''
      if (!name || seen.has(name.toLowerCase())) continue
      seen.add(name.toLowerCase())
      extras.push(name)
    }
    return [...SPORTS, ...extras.sort((a, b) => a.localeCompare(b))]
  }, [games])

  const [sport, setSport] = useState('')
  const [sportInvalid, setSportInvalid] = useState(false)
  const [customSport, setCustomSport] = useState('')
  const [title, setTitle] = useState('')
  const [titleInvalid, setTitleInvalid] = useState(false)
  const [skill, setSkill] = useState(SKILLS[0])
  const [date, setDate] = useState('')
  const [dateInvalid, setDateInvalid] = useState(false)
  const [time, setTime] = useState(() => `${String(new Date().getHours()).padStart(2, '0')}:00`)
  const [timeInvalid, setTimeInvalid] = useState(false)
  const [durationMins, setDurationMins] = useState(90)
  const [maxPlayers, setMaxPlayers] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const [locations, setLocations] = useState([])
  const [locationId, setLocationId] = useState('')
  const [locationIdInvalid, setLocationIdInvalid] = useState(false)
  const selectedLocation = locations.find((l) => String(l.id) === locationId)
  const [newLocationName, setNewLocationName] = useState('')
  const [newLocationAddress, setNewLocationAddress] = useState('')
  const [addressValid, setAddressValid] = useState(null)
  const [geocoded, setGeocoded] = useState(null)

  const checkAddress = async () => {
    const value = newLocationAddress.trim()
    if (!value) return setAddressValid(null)
    try {
      const { lat, lng, formattedAddress } = await geocodeAddress(value)
      setNewLocationAddress(formattedAddress)
      setGeocoded({ address: formattedAddress, lat, lng })
      setAddressValid(true)
    } catch (err) {
      console.error(err.message)
      setAddressValid(false)
    }
  }

  useEffect(() => {
    api('GET', '/api/locations')
      .then((rows) => setLocations(rows))
      .catch(() => setError('Couldn’t load the list of locations.'))
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    const resolvedSport = sport === ADD_NEW ? customSport.trim() : sport
    const titleBad = !title.trim()
    const sportBad = !sport
    const dateBad = !date
    const timeBad = !time
    const locationBad = !locationId

    setTitleInvalid(titleBad)
    setSportInvalid(sportBad)
    setDateInvalid(dateBad)
    setTimeInvalid(timeBad)
    setLocationIdInvalid(locationBad)

    if (titleBad || sportBad || dateBad || timeBad || locationBad) return
    if (!resolvedSport) return setError('Enter a name for the new sport.')
    const durationNum = Number(durationMins)
    if (!Number.isInteger(durationNum) || durationNum < 1) return setError('Enter a valid duration.')
    const maxPlayersNum = Number(maxPlayers)
    if (!Number.isInteger(maxPlayersNum) || maxPlayersNum < MIN_PLAYERS || maxPlayersNum > MAX_PLAYERS)
      return setError(`Players must be between ${MIN_PLAYERS} and ${MAX_PLAYERS}.`)
    if (locationId === ADD_NEW && !newLocationName.trim()) return setError('Enter a name for the new location.')
    if (locationId === ADD_NEW && !newLocationAddress.trim()) return setError('Enter an address for the new location.')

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
        sport: resolvedSport,
        locationId: resolvedLocationId,
        time: new Date(`${date}T${time}`).toISOString(),
        ownerId: user.id,
        skill,
        durationMins: durationNum,
        maxPlayers: maxPlayersNum,
        ...(title.trim() ? { title: title.trim() } : {}),
      })
      navigate(`/games/${created.id}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <main className="discover-page">
      <h1 style={{ fontStyle: 'italic' }}>Create game</h1>

      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 640 }}>
        <label style={{ ...labelStyle, color: titleInvalid ? 'var(--error)' : labelStyle.color }}>
          Title
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              setTitleInvalid(false)
            }}
            onBlur={() => setTitleInvalid(!title.trim())}
            placeholder="Give your game a name"
            style={{ ...inputStyle, border: titleInvalid ? '1px solid var(--error)' : inputStyle.border }}
          />
        </label>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, flex: sport === ADD_NEW ? '0 0 100px' : 1, color: sportInvalid ? 'var(--error)' : labelStyle.color }}>
            Sport
            <select
              value={sport}
              onChange={(e) => {
                setSport(e.target.value)
                setSportInvalid(false)
              }}
              onBlur={() => setSportInvalid(!sport)}
              style={{
                ...inputStyle,
                width: '100%',
                border: sportInvalid ? '1px solid var(--error)' : inputStyle.border,
                color: sport ? inputStyle.color : 'var(--muted)',
              }}
            >
              <option value="" disabled>Select a sport…</option>
              {sportOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              <option value={ADD_NEW}>New…</option>
            </select>
          </label>

          {sport === ADD_NEW && (
            <label style={{ ...labelStyle, flex: 1, minWidth: 160 }}>
              New sport name
              <input
                type="text"
                value={customSport}
                onChange={(e) => setCustomSport(e.target.value)}
                placeholder="e.g. Pickleball"
                style={inputStyle}
              />
            </label>
          )}
        </div>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, flex: locationId === ADD_NEW ? '0 0 100px' : 1, color: locationIdInvalid ? 'var(--error)' : labelStyle.color }}>
            Location
            <select
              value={locationId}
              onChange={(e) => {
                setLocationId(e.target.value)
                setLocationIdInvalid(false)
              }}
              onBlur={() => setLocationIdInvalid(!locationId)}
              style={{
                ...inputStyle,
                width: '100%',
                border: locationIdInvalid ? '1px solid var(--error)' : inputStyle.border,
                color: locationId ? inputStyle.color : 'var(--muted)',
              }}
            >
              <option value="" disabled>Select a location…</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              <option value={ADD_NEW}>New…</option>
            </select>
          </label>

          {locationId !== ADD_NEW && selectedLocation && (
            <label style={{ ...labelStyle, flex: 2 }}>
              Address
              <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', color: 'var(--muted)', cursor: 'default', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                {selectedLocation.address || "Location Doesn't Specify an Address"}
              </div>
            </label>
          )}

          {locationId === ADD_NEW && (
            <>
              <label style={{ ...labelStyle, flex: 1, minWidth: 160 }}>
                New location name
                <input
                  type="text"
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  placeholder="e.g. Drake Stadium fields"
                  style={inputStyle}
                />
              </label>
              <label style={{ ...labelStyle, flex: 1, minWidth: 200, color: addressValid === false ? 'var(--error)' : labelStyle.color }}>
                New location address
                <input
                  type="text"
                  value={newLocationAddress}
                  onChange={(e) => {
                    setNewLocationAddress(e.target.value)
                    setAddressValid(null)
                    setGeocoded(null)
                  }}
                  onBlur={checkAddress}
                  placeholder="e.g. 301 Westwood Plaza, Los Angeles, CA 90095"
                  style={{
                    ...inputStyle,
                    border: addressValid === false ? '1px solid var(--error)' : inputStyle.border,
                  }}
                />
              </label>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, flex: 1, minWidth: 200 }}>
            Skill level
            <select value={skill} onChange={(e) => setSkill(e.target.value)} style={{ ...inputStyle, width: '100%' }}>
              {SKILLS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>

          <label style={labelStyle}>
            Max players
            <input
              type="number"
              min={MIN_PLAYERS}
              max={MAX_PLAYERS}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(e.target.value)}
              style={{ ...inputStyle, width: 100 }}
            />
          </label>
        </div>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, flex: 1, color: dateInvalid ? 'var(--error)' : labelStyle.color }}>
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setDateInvalid(false)
              }}
              style={{ ...inputStyle, border: dateInvalid ? '1px solid var(--error)' : inputStyle.border }}
            />
          </label>

          <label style={{ ...labelStyle, flex: 1, color: timeInvalid ? 'var(--error)' : labelStyle.color }}>
            Start time
            <input
              type="time"
              step={900}
              value={time}
              onChange={(e) => {
                setTime(e.target.value)
                setTimeInvalid(false)
              }}
              style={{ ...inputStyle, border: timeInvalid ? '1px solid var(--error)' : inputStyle.border }}
            />
          </label>

          <label style={{ ...labelStyle, minWidth: 100 }}>
            Duration
            <div style={{ ...inputStyle, display: 'flex', alignItems: 'center', gap: 4 }}>
              <input // HOURS
                min={0}
                max={DURATION_MAX_HR}
                value={Math.floor(durationMins / 60)}
                onChange={(e) => {
                  const raw = Number(e.target.value) % 10 || 0 // if input is >10, assume there was already a number
                                                               // and the user is trying to overwrite it with their next typed digit
                  const minutePart = durationMins % 60
                  setDurationMins(Math.min(DURATION_MAX, Math.max(0, raw) * 60 + minutePart))
                }}
                onFocus={(e) => e.target.select()}
                style={{ border: 0, background: 'transparent', padding: 0, width: 10, font: inputStyle.font, color: inputStyle.color }}
              />
              <span>:</span>
              <input // MINUTES
                type="number"
                step={DURATION_STEP}
                value={durationMins % 60}
                onChange={(e) => {
                  const raw = Number(e.target.value) || 0
                  const hourPart = Math.floor(durationMins / 60)
                  setDurationMins(Math.min(DURATION_MAX, Math.max(DURATION_STEP, hourPart * 60 + raw)))
                }}
                onBlur={() => {
                  const hourPart = Math.floor(durationMins / 60)
                  const snapped = Math.round((durationMins % 60) / DURATION_STEP) * DURATION_STEP
                  setDurationMins(snapped >= 60 ? Math.min(DURATION_MAX_HR, hourPart + 1) * 60 : hourPart * 60 + snapped)
                }}
                style={{ border: 0, background: 'transparent', padding: 0, width: 48, font: inputStyle.font, color: inputStyle.color }}
              />
            </div>
          </label>
        </div>

        {error && <p role="alert" style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--error)' }}>{error}</p>}

        <button
          type="submit"
          disabled={busy}
          style={{
            height: 44,
            padding: '0 22px',
            borderRadius: 999,
            border: 0,
            background: 'var(--ink)',
            color: '#fff',
            font: `700 15px ${font}`,
            cursor: 'pointer',
            opacity: busy ? 0.5 : 1,
            alignSelf: 'flex-start',
          }}
        >
          {busy ? 'Creating…' : 'Create game'}
        </button>
      </form>
    </main>
  )
}

export default CreateGame
