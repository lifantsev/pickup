// Finds a home location with Google's Geocoding API, either from typed text or from coordinates.
// A home location is { label, lat, lng }. The label is only an area ("Westwood, Los Angeles"),
// because other players see it, and the coordinates are rounded to about 1 km: they're only used
// to work out distances, so the exact address is never stored.

const round = (degrees) => Math.round(degrees * 100) / 100

const AREA_TYPES = ['neighborhood', 'sublocality', 'postal_town', 'locality', 'administrative_area_level_2']

function areaLabel(results) {
  const components = results.flatMap((result) => result.address_components)
  const named = (type) => components.find((part) => part.types.includes(type))
  const area = AREA_TYPES.map(named).find(Boolean)
  if (!area) return null
  const city = named('locality') ?? named('postal_town')
  const wider = city && city.long_name !== area.long_name
    ? city.long_name
    : named('administrative_area_level_1')?.short_name
  return (wider ? `${area.long_name}, ${wider}` : area.long_name).slice(0, 80)
}

async function geocode(params) {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  const query = new URLSearchParams({ ...params, key })
  const res = await fetch(`https://maps.googleapis.com/maps/api/geocode/json?${query}`)
  const data = res.ok ? await res.json() : {}
  if (data.status === 'ZERO_RESULTS') throw new Error('Couldn’t find that place. Try a city or neighborhood.')
  if (data.status !== 'OK') throw new Error('Couldn’t look up that place. Please try again.')
  return data.results
}

export async function homeFromText(text) {
  const [result] = await geocode({ address: text })
  const label = areaLabel([result])
  if (!label) throw new Error('Enter a city or neighborhood.')
  const { lat, lng } = result.geometry.location
  return { label, lat: round(lat), lng: round(lng) }
}

export async function homeFromBrowser() {
  const coords = await new Promise((resolve, reject) => {
    const fail = () => reject(new Error('Couldn’t get your location. Enter a city or neighborhood instead.'))
    if (!navigator.geolocation) return fail()
    navigator.geolocation.getCurrentPosition((position) => resolve(position.coords), fail, { timeout: 10000 })
  })
  const lat = round(coords.latitude)
  const lng = round(coords.longitude)
  const label = areaLabel(await geocode({ latlng: `${lat},${lng}` }))
  if (!label) throw new Error('Couldn’t name your area. Enter a city or neighborhood instead.')
  return { label, lat, lng }
}
