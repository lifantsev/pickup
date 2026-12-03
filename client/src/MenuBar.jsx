import { Link, NavLink } from 'react-router-dom'

// Links without a `to` are placeholders. Once the page is built, add its `to` here
// and a matching route in App.jsx.
const links = [
  { to: '/discover', label: 'Discover' },
  { to: '/my-games', label: 'My games' },
  { label: 'Map' },
  { to: '/create-game', label: 'Create game' },
  { to: '/profile', label: 'Profile' },
]

function MenuBar() {
  return (
    <header className="menu-bar">
      <Link className="menu-bar-logo" to="/discover">pickup</Link>
      <nav className="menu-bar-links" aria-label="Primary">
        {links.map(({ to, label }) => (
          to
            ? <NavLink key={label} className="menu-bar-link" to={to}>{label}</NavLink>
            : <button key={label} type="button" className="menu-bar-link" title="Coming soon" disabled>{label}</button>
        ))}
      </nav>
    </header>
  )
}

export default MenuBar
