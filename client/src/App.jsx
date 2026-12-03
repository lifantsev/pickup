import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useMatch, useParams } from 'react-router-dom'
import StateBox from './StateBox.jsx'
import MenuBar from './MenuBar.jsx'
import SignIn from './pages/SignIn'
import Discover from './pages/Discover.jsx'
import MyGames from './pages/MyGames.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Profile from './pages/Profile.jsx'
import CreateGame from './pages/CreateGame.jsx'
import GameDetails from './GameDetails.jsx'
import { useUserLocation } from './useUserLocation.js'

// The key starts the page fresh when the URL switches to another game.
function GameDetailsRoute() {
  const { id } = useParams()
  return <GameDetails key={id} gameId={id} />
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

  const onDiscover = useMatch('/discover') !== null
  const onMyGames = useMatch('/my-games') !== null
  const onCreateGame = useMatch('/create-game') !== null
  // A profile shows its upcoming games as Discover cards, with your own Join button.
  const onOwnProfile = useMatch('/profile') !== null
  const onOtherProfile = useMatch('/users/:id') !== null
  const onProfile = onOwnProfile || onOtherProfile
  // These pages are all built from the same /api/games response.
  const needsGames = onDiscover || onMyGames || onCreateGame || onProfile

  const userId = user?.id ?? null
  const userLocation = useUserLocation(needsGames && userId !== null)
  // Bumping this refetches the games.
  const [reloadKey, setReloadKey] = useState(0)

  const updateGame = (id, changes) =>
    setGames((list) => list.map((game) => (game.id === id ? { ...game, ...changes } : game)))

  // Waits for sign-in, because the response includes the viewer's own status in each game.
  // Refetch each time Discover opens so player counts are current. The previous list stays on
  // screen meanwhile, which also lets the browser restore the scroll position.
  useEffect(() => {
    if (!needsGames || userId === null) return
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
        if (signal.aborted) return
        setGames(data)
        setError(null)
      })
      .catch((err) => {
        if (!signal.aborted) setError(err.message)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [needsGames, userId, reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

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
    return <StateBox kind="loading" message="Checking your session…" />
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
      viewerEmail={user.email}
      onLogout={handleLogout}
      loggingOut={loggingOut}
      logoutError={logoutError}
      games={games}
      userLocation={userLocation}
      onGameChange={updateGame}
      onReload={() => setReloadKey((key) => key + 1)}
    />
  )
  
  // ------------------------
  return (
    <>
      <MenuBar />
      <Routes>
        <Route path="/discover" element={
          <Discover
            games={games}
            loading={loading}
            error={error}
            userLocation={userLocation}
            onGameChange={updateGame}
            onReload={() => setReloadKey((key) => key + 1)}
          />
        } />
        <Route path="/my-games" element={
          <MyGames
            games={games}
            loading={loading}
            error={error}
            userLocation={userLocation}
            onGameChange={updateGame}
            onReload={() => setReloadKey((key) => key + 1)}
          />
        } />
        <Route path="/games/:id" element={<GameDetailsRoute />} />
        <Route path="/profile" element={profilePage} />
        <Route path="/users/:id" element={profilePage} />
        <Route path="/onboarding" element={<Navigate to="/discover" replace />} />
        <Route path="/create-game" element={<CreateGame games={games} user={user} />} />
        {/* Anything else, like / or an old /map link, goes to Discover. */}
        <Route path="*" element={<Navigate to="/discover" replace />} />
      </Routes>
    </>
  )
}

export default App
