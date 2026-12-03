import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'

const SKILLS = ['All levels', 'Beginner', 'Intermediate', 'Advanced']
const ADD_NEW = '__add_new__'
const MINUTES = ['00', '15', '30', '45']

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
  const existingSports = useMemo(() => {
    const sports = (games ?? [])
      .map((game) => (typeof game.sport === 'string' ? game.sport.trim() : ''))
      .filter(Boolean)
    return Array.from(new Set(sports)).sort((a, b) => a.localeCompare(b))
  }, [games])

  const [sport, setSport] = useState(existingSports[0] ?? ADD_NEW)
  const [customSport, setCustomSport] = useState('')
  const [title, setTitle] = useState('')
  const [skill, setSkill] = useState(SKILLS[0])
  const [date, setDate] = useState('')
  // Hour is a free-typable textbox; minute is a dropdown of the four quarter-hour options
  // (native <input type="time" step> renders its own stepped dropdown, whose option order
  // we can't control — so the minute list is a plain <select> we own instead).
  const [hour, setHour] = useState(() => String(new Date().getHours()).padStart(2, '0'))
  const [minute, setMinute] = useState('00')
  const [durationMin, setDurationMin] = useState(60)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const [locations, setLocations] = useState([])
  const [locationId, setLocationId] = useState('')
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
      .then((rows) => {
        setLocations(rows)
        setLocationId((current) => current || (rows[0] ? String(rows[0].id) : ADD_NEW))
      })
      .catch(() => setError('Couldn’t load the list of locations.'))
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    const resolvedSport = sport === ADD_NEW ? customSport.trim() : sport
    if (!resolvedSport) return setError('Pick a sport, or enter a name for the new one.')
    const hourNum = Number(hour)
    if (!date || !/^\d{1,2}$/.test(hour) || hourNum < 0 || hourNum > 23) return setError('Pick a date and a valid start time.')
    const durationNum = Number(durationMin)
    if (!Number.isInteger(durationNum) || durationNum < 1) return setError('Enter a valid duration.')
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
        time: new Date(`${date}T${String(hourNum).padStart(2, '0')}:${minute}`).toISOString(),
        ownerId: user.id,
        skill,
        durationMin: durationNum,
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
        <label style={labelStyle}>
          Title
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give your game a name"
            style={inputStyle}
          />
        </label>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={{ ...labelStyle, flex: sport === ADD_NEW ? '0 0 100px' : 1 }}>
            Sport
            <select value={sport} onChange={(e) => setSport(e.target.value)} style={{ ...inputStyle, width: '100%' }}>
              {existingSports.map((s) => <option key={s} value={s}>{s}</option>)}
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
          <label style={{ ...labelStyle, flex: locationId === ADD_NEW ? '0 0 100px' : 1 }}>
            Location
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)} style={{ ...inputStyle, width: '100%' }}>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              <option value={ADD_NEW}>New…</option>
            </select>
            {locationId !== ADD_NEW && selectedLocation?.address && (
              <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--muted)' }}>{selectedLocation.address}</span>
            )}
          </label>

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

        <label style={labelStyle}>
          Skill level
          <select value={skill} onChange={(e) => setSkill(e.target.value)} style={inputStyle}>
            {SKILLS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <label style={labelStyle}>
            Date
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={inputStyle} />
          </label>

          <label style={labelStyle}>
            Start time
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={hour}
                onChange={(e) => setHour(e.target.value.replace(/\D/g, '').slice(0, 2))}
                placeholder="HH"
                style={{ ...inputStyle, width: 64, textAlign: 'center' }}
              />
              <select value={minute} onChange={(e) => setMinute(e.target.value)} style={inputStyle}>
                {MINUTES.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </label>

          <label style={labelStyle}>
            Duration (minutes)
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="number"
                min={15}
                step={15}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
                style={{ ...inputStyle, width: 120 }}
              />
              {Number(durationMin) >= 60 && (
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                  {Math.floor(Number(durationMin) / 60)}h{Number(durationMin) % 60 ? ` ${Number(durationMin) % 60}m` : ''}
                </span>
              )}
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
