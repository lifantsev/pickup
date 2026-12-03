import { Link, NavLink, useLocation } from 'react-router-dom'

// Links without a `to` are placeholders. Once the page is built, add its `to` here
// and a matching route in App.jsx.
const links = [
  { to: '/discover', label: 'Discover' },
  { to: '/my-games', label: 'My games' },
  { to: '/create-game', label: 'Create game' },
  { to: '/profile', label: 'Profile' },
]

// On a game's page or someone else's profile, the tab you were on stays highlighted (state.from,
// set by the game cards, the map and the player links; see GameDetails.jsx). A pasted link to
// someone's profile counts as Discover, where its back link goes.
const FROM_TAB = { discover: '/discover', 'my-games': '/my-games', profile: '/profile' }

function MenuBar() {
  const { pathname, state } = useLocation()
  const inside = pathname.startsWith('/games/') || pathname.startsWith('/users/')
  const gameTab = inside ? (FROM_TAB[state?.from] ?? (pathname.startsWith('/users/') ? '/discover' : null)) : null

  return (
    <header className="menu-bar">
      <Link className="menu-bar-logo" to="/discover">pickup</Link>
      {/* Discover puts its search bar here (with a portal), so it sits next to the logo. */}
      <div id="menu-bar-search" className="menu-bar-search" />
      <nav className="menu-bar-links" aria-label="Primary">
        {links.map(({ to, label }) => (
          to
            ? (
              <NavLink
                key={label}
                to={to}
                className={({ isActive }) => (isActive || to === gameTab ? 'menu-bar-link active' : 'menu-bar-link')}
              >
                {label}
              </NavLink>
            )
            : <button key={label} type="button" className="menu-bar-link" title="Coming soon" disabled>{label}</button>
        ))}
      </nav>
    </header>
  )
}

export default MenuBar
