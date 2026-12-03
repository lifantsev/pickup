import { useEffect, useState } from 'react'

const browserLocation = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, source: 'browser' }),
      () => resolve(null), // denied, unavailable or timed out
      { timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  })

const homeLocation = async () => {
  try {
    const res = await fetch('/api/me')
    const home = res.ok ? (await res.json()).homeLocation : null
    return home ? { lat: home.lat, lng: home.lng, source: 'home' } : null
  } catch {
    return null
  }
}

// The user's location: the browser's if they allow it, else their profile's home location, else
// null. Only used in the browser to work out distances; it is never sent to the server.
export function useUserLocation(enabled) {
  const [location, setLocation] = useState(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const update = async () => {
      const found = (await browserLocation()) ?? (await homeLocation())
      if (!cancelled) setLocation(found)
    }
    update()
    return () => {
      cancelled = true
    }
  }, [enabled])

  return location
}
