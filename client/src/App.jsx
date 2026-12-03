import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useMatch, useParams } from 'react-router-dom'
import MenuBar from './MenuBar.jsx'
import SignIn from './pages/SignIn'
import Discover from './pages/Discover.jsx'
import MyGames from './pages/MyGames.jsx'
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

  const location = useLocation()

  const onDiscover = useMatch('/discover') !== null
  const onMyGames = useMatch('/my-games') !== null
  const onCreateGame = useMatch('/create-game') !== null
  // All three pages are built from the same /api/games response.
  const needsGames = onDiscover || onMyGames || onCreateGame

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

  if (checking) return <p role="status">Checking your session...</p>

  // Pages that need an account send signed-out visitors to /signin and remember where they
  // were headed, so sign-in can bring them back there.
  const requireSignIn = (page) =>
    user ? page : <Navigate to="/signin" replace state={{ from: location.pathname }} />
  const afterSignIn = location.state?.from ?? '/discover'

  return (
    <>
      {location.pathname !== '/signin' && <MenuBar />}
      <Routes>
        {/* The map is part of Discover now; old /map links go there. */}
        <Route path="/map" element={<Navigate to="/discover" replace />} />
        <Route
          path="/signin"
          element={user ? <Navigate to={afterSignIn} replace /> : <SignIn onSignedIn={setUser} />}
        />
        <Route
          path="/discover"
          element={requireSignIn(
            <Discover
              games={games}
              loading={loading}
              error={error}
              userLocation={userLocation}
              onGameChange={updateGame}
              onReload={() => setReloadKey((key) => key + 1)}
            />,
          )}
        />
        <Route
          path="/my-games"
          element={requireSignIn(
            <MyGames
              games={games}
              loading={loading}
              error={error}
              userLocation={userLocation}
              onGameChange={updateGame}
              onReload={() => setReloadKey((key) => key + 1)}
            />,
          )}
        />
        <Route path="/games/:id" element={requireSignIn(<GameDetailsRoute />)} />
        <Route path="/create-game" element={requireSignIn(<CreateGame games={games} user={user} />)} />
        <Route path="/profile" element={requireSignIn(<Profile user={user} />)} />
        <Route path="*" element={requireSignIn(<Navigate to="/discover" replace />)} />
      </Routes>
    </>
  )
}

export default App
