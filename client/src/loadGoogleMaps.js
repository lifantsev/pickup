// Loads the Google Maps JavaScript API once and resolves when window.google.maps is ready.
// Separate from loadGoogleScript.js, which loads Google Identity Services for the sign-in button.
//
// The key comes from VITE_GOOGLE_MAPS_API_KEY in client/.env. It ships in the bundle, as every
// browser Maps key does, so restrict it to the Maps JavaScript API and to our origins in the
// Google Cloud console. VITE_GOOGLE_MAP_ID is optional: it picks up the map style configured in
// the console, and the map falls back to the default style when it isn't set.

const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
export const MAP_ID = import.meta.env.VITE_GOOGLE_MAP_ID || undefined

const CALLBACK = '__sportsmeetGoogleMapsReady'
let promise = null

const isReady = () => Boolean(window.google?.maps?.Map)

export function loadGoogleMaps() {
  if (isReady()) return Promise.resolve()
  if (promise) return promise
  if (!KEY) return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not set in client/.env'))

  promise = new Promise((resolve, reject) => {
    // Google calls this when the API is usable; its own script tag has no useful load event.
    // With loading=async only the core API is guaranteed here, so ask for the "maps" library
    // explicitly: google.maps.Map and google.maps.Circle both come from it.
    window[CALLBACK] = async () => {
      delete window[CALLBACK]
      try {
        await window.google.maps.importLibrary('maps')
        resolve()
      } catch (err) {
        promise = null
        reject(err)
      }
    }

    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&v=weekly&loading=async&callback=${CALLBACK}`
    script.async = true
    script.addEventListener('error', () => {
      script.remove()
      delete window[CALLBACK]
      promise = null
      reject(new Error('Failed to load Google Maps'))
    })
    document.head.appendChild(script)
  })

  return promise
}
