import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import MenuBar from './MenuBar.jsx'
import SignIn from './pages/SignIn'
import Discover from './pages/Discover.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Profile from './pages/Profile.jsx'
import GameDetails from './GameDetails.jsx'

function GameDetailsRoute() {
  const { gameId } = useParams()
  return <GameDetails key={gameId} gameId={gameId} />
}

// App loads the data; Discover decides how to display it.
function App() {
  const [games, setGames] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState(null)

  const { pathname } = useLocation()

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

  // ---ONBOARDING PATHWAYS---

  if (checking) {
    return <p role="status">Checking your session…</p>
  }

  if (!user) {
    return pathname === '/profile'
      ? <SignIn onSignedIn={setUser} />
      : <Navigate to="/profile" replace />
  }

  if (user.onboardingCompleted !== true) {
    return pathname === '/onboarding'
      ? <Onboarding key={user.id} onCompleted={setUser} />
      : <Navigate to="/onboarding" replace />
  }
  const profilePage = (
    <Profile
      viewerId={user.id}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      logoutError={logoutError}
    />
  )
  
  // ------------------------
  return (
    <>
      <MenuBar />
      <Routes>
        <Route path="/discover" element={<Discover games={games} loading={loading} error={error} />} />
        <Route path="/profile" element={profilePage} />
        <Route path="/onboarding" element={<Navigate to="/discover" replace />} />
        <Route path="/users/:id" element={profilePage} />
        <Route path="/games/:gameId" element={<GameDetailsRoute />} />
        <Route path="*" element={<Navigate to="/discover" replace />} />
      </Routes>
    </>
  )
}

export default App
