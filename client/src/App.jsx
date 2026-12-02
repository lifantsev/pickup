import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import MenuBar from './MenuBar.jsx'
import SignIn from './pages/SignIn'
import Discover from './pages/Discover.jsx'
import Profile from './pages/Profile.jsx'
import MapPage from './MapPage.jsx'
import GameDetails from './GameDetails.jsx'

function GameDetailsRoute() {
  const { id } = useParams()
  return <GameDetails gameId={id} />
}

// App loads the data; Discover decides how to display it.
function App() {
  const [games, setGames] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  const location = useLocation()
  const navigate = useNavigate()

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
        {/* The map is public. Joining a game from it still needs an account. */}
        <Route
          path="/map"
          element={
            <MapPage
              user={user}
              onSignInNeeded={() => navigate('/signin', { state: { from: '/map' } })}
              games={games}
              gamesLoading={loading}
              gamesError={error}
            />
          }
        />
        <Route
          path="/signin"
          element={user ? <Navigate to={afterSignIn} replace /> : <SignIn onSignedIn={setUser} />}
        />
        <Route
          path="/discover"
          element={requireSignIn(<Discover games={games} loading={loading} error={error} />)}
        />
        <Route path="/games/:id" element={requireSignIn(<GameDetailsRoute />)} />
        <Route path="/profile" element={requireSignIn(<Profile user={user} />)} />
        <Route path="*" element={requireSignIn(<Navigate to="/discover" replace />)} />
      </Routes>
    </>
  )
}

export default App
