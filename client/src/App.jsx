import { useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import MenuBar from './MenuBar.jsx'
import SignIn from './pages/SignIn'
import Discover from './pages/Discover.jsx'
import Profile from './pages/Profile.jsx'

// App loads the data; Discover decides how to display it.
function App() {
  const [games, setGames] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState(null)

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError(null)

    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        // requireSameOrigin middleware requires json content type
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      if (response.status !== 204) {
        throw new Error(`Logout failed with HTTP ${response.status}`)
      }

      setUser(null)
    } catch {
      setLogoutError('Could not log out. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    // TODO(discover 6): Fetch with the selected filters and page cursor once the API
    // supports them. Reset the list on filter changes.
    fetch('/api/games', { signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json()
      })
      .then((data) => {
        if (!signal.aborted) setGames(data)
      })
      .catch((err) => {
        if (!signal.aborted) setError(err.message)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })

    fetch('/api/auth/me', { credentials: 'include', signal })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => {
        if (!signal.aborted) setUser(data?.user ?? null)
      })
      .catch(() => {
        if (!signal.aborted) setUser(null)
      })
      .finally(() => {
        if (!signal.aborted) setChecking(false)
      })

    return () => controller.abort()

    
  }, [])

  let profilePage
  
  if (checking) {
    profilePage = <p role="status">Checking your session...</p>
  } else if (user){
    profilePage = (
      <div>
      <p>Signed in as {user.name}</p> 
      <button type="button" onClick={handleLogout} disabled={loggingOut}>
        {loggingOut ? 'Logging out...' : 'Log out'}
      </button>
      {logoutError && <p role="alert">{logoutError}</p>}
      </div>
    )
  } else {
    profilePage = <SignIn onSignedIn={setUser} />
  }
  
  return (
    <>
      <MenuBar />
      <Routes>
        <Route path="/discover" element={<Discover games={games} loading={loading} error={error} />} />
        <Route path="/profile" element={profilePage} />
        <Route path="*" element={<Navigate to="/discover" replace />} />
      </Routes>
    </>
  )
}

export default App
