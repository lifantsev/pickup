import { avatarColors } from '../Avatar.jsx'
import { useEffect, useState } from 'react'
import { FaEnvelope, FaLocationDot } from 'react-icons/fa6'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api.js'
import GameRow from '../GameRow.jsx'
import SportIcon from '../SportIcon.jsx'
import SportSkillPicker from '../SportSkillPicker.jsx'
import HomeLocationField from '../HomeLocationField.jsx'
import { useHomeLocation } from '../useHomeLocation.js'
import { gameMiles } from '../distance.js'
import './Profile.css'

const BIO_LIMIT = 300 // same limit as the server (server/services/users.js)

// { Soccer: 'Intermediate' } <-> [{ sport: 'Soccer', skill: 'Intermediate' }]
const toSkillMap = (sports) => Object.fromEntries(sports.map(({ sport, skill }) => [sport, skill]))
const toSportList = (skills) => Object.entries(skills).map(([sport, skill]) => ({ sport, skill }))

// The profile's games as Discover cards. `games` is App's /api/games list: a game found there gets
// a full card with your own join button; anything else uses the profile's copy, with tags instead.
// `from` and `backLabel` go into the cards' links (see GameRow), so a game opened from here
// keeps the same menu tab and comes back here.
function MatchList({ title, matches, emptyMessage, upcoming, games, userLocation, onGameChange, onReload, from, backLabel }) {
  const gamesById = new Map(games.map((game) => [game.id, game]))
  return (
    <section className="profile-section">
      <h2>{title}</h2>
      {matches.length === 0 ? (
        <p className="profile-empty">{emptyMessage}</p>
      ) : (
        <ul className="game-list">
          {matches.map((match) => {
            const live = gamesById.get(match.id)
            const role = upcoming || match.role === 'Hosted' ? match.role : 'Played'
            const tags = match.status === 'canceled' ? [role, 'Canceled'] : [role]
            return (
              <li key={match.id}>
                {upcoming && live && match.status !== 'canceled' ? (
                  <GameRow
                    game={live}
                    miles={gameMiles(live, userLocation)}
                    onGameChange={onGameChange}
                    onReload={onReload}
                    from={from}
                    backLabel={backLabel}
                  />
                ) : (
                  <GameRow game={live ?? match} from={from} backLabel={backLabel} tags={tags} compact={!upcoming} />
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// "← Back to game" when the profile was opened from a game's player list (GameDetails.jsx passes
// state.returnTo). Someone else's profile opened any other way goes back a page, or to Discover
// when there's no page to go back to (a pasted link). Your own profile, opened from the menu,
// has no back link, like the other tabs.
function BackLink({ isOwn }) {
  const { state } = useLocation()
  const navigate = useNavigate()
  const returnTo = state?.returnTo
  if (returnTo) {
    return (
      <Link className="profile-back" to={returnTo.path} state={returnTo.state}>
        ← {returnTo.label}
      </Link>
    )
  }
  if (isOwn) return null
  // React Router numbers history entries in this app; 0 means this is the first one.
  const canGoBack = (window.history.state?.idx ?? 0) > 0
  return canGoBack ? (
    <button type="button" className="profile-back" onClick={() => navigate(-1)}>← Back</button>
  ) : (
    <Link className="profile-back" to="/discover">← All games</Link>
  )
}

function ProfileView({ id, isOwn, viewerEmail, onLogout, loggingOut, logoutError, games, userLocation, onGameChange, onReload }) {
  // Your own profile is the Profile tab. Someone else's stays on the tab you came from.
  const { state: pageState } = useLocation()
  const tab = isOwn ? 'profile' : (pageState?.from ?? 'discover')
  const [state, setState] = useState({ status: 'loading' })
  // While editing your own profile: the unsaved bio and sports. null when not editing.
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [triedSave, setTriedSave] = useState(false)
  // The home location box while editing (Dom's field from Set up profile: type a place or
  // "Use my location", which asks the browser for permission; saved rounded to about 1 km).
  const home = useHomeLocation()

  useEffect(() => {
    const controller = new AbortController()

    async function loadProfile() {
      try {
        const response = await fetch(`/api/users/${encodeURIComponent(id)}`, {
          credentials: 'include',
          signal: controller.signal,
        })

        if (response.status === 404) {
          if (!controller.signal.aborted) setState({ status: 'missing' })
          return
        }
        if (!response.ok) {
          const body = await response.json().catch(() => null)
          throw new Error(body?.error ?? 'Could not load this profile.')
        }

        const profile = await response.json()
        if (!controller.signal.aborted) setState({ status: 'ready', profile })
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({ status: 'error', message: error.message })
        }
      }
    }

    void loadProfile()
    return () => controller.abort()
  }, [id])

  const profile = state.profile
  const upcoming = []
  const history = []
  const now = Date.now()

  for (const match of profile?.history ?? []) {
    if (match.status !== 'canceled' && Date.parse(match.time) > now) {
      upcoming.push(match)
    } else {
      history.push(match)
    }
  }
  // Soonest first for what's coming up; most recent first for history.
  upcoming.sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
  history.sort((a, b) => Date.parse(b.time) - Date.parse(a.time))

  const initials = profile?.name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]).join('').toUpperCase()

  const editing = draft !== null
  const startEditing = async () => {
    setDraft({ name: profile.name, bio: profile.bio ?? '', skills: toSkillMap(profile.sports) })
    setSaveError(null)
    setTriedSave(false)
    // Your saved home location (only your own profile has its coordinates).
    try {
      const { user } = await api('GET', '/api/users/me')
      home.choose(user.homeLocation ?? null)
    } catch {
      home.choose(null)
    }
  }
  const missingSkill = editing && Object.values(draft.skills).some((skill) => !skill)
  const missingName = editing && !draft.name.trim()

  const saveProfile = async () => {
    setTriedSave(true)
    if (missingSkill || missingName || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      // Looks up a typed place; undefined means it couldn't, and the field says why.
      const homeLocation = await home.resolve()
      if (homeLocation === undefined) return
      const { user } = await api('PATCH', '/api/users/me', {
        name: draft.name.trim(),
        bio: draft.bio.trim(),
        sports: toSportList(draft.skills),
        homeLocation,
      })
      setState({
        status: 'ready',
        profile: { ...profile, name: user.name, bio: user.bio, sports: user.sports, homeLabel: user.homeLocation?.label ?? null },
      })
      setDraft(null)
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="discover-page profile-page">
      {/* The menu bar already says Profile; this heading is for screen readers. */}
      <h1 className="visually-hidden">{isOwn ? 'Your profile' : `${profile?.name ?? 'Player'}’s profile`}</h1>
      <BackLink isOwn={isOwn} />

      {isOwn && logoutError && <p role="alert">{logoutError}</p>}
      {state.status === 'loading' && <p role="status">Loading profile…</p>}
      {state.status === 'missing' && <p>Profile not found.</p>}
      {state.status === 'error' && <p role="alert">{state.message}</p>}

      {profile && (
        <>
          <div className="profile-banner" aria-hidden="true" />
          <div className="profile-identity">
            {/* The same round bubble and color pair as this person's in Game Details (Avatar.jsx). */}
            <span
              className="profile-avatar"
              aria-hidden="true"
              style={{ '--avatar-bg': avatarColors(profile.id)[0], '--avatar-fg': avatarColors(profile.id)[1] }}
            >
              {initials}
            </span>
            <div className="profile-text">
              {editing ? (
                <label className="profile-name-edit">
                  <span className="visually-hidden">Name</span>
                  <input
                    value={draft.name}
                    maxLength={60}
                    aria-invalid={triedSave && missingName ? true : undefined}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  />
                  {triedSave && missingName && <span className="profile-name-error" role="alert">Enter a name.</span>}
                </label>
              ) : (
                <h2 className="profile-name">{profile.name}</h2>
              )}
              {/* Your sign-in email, on your own profile only. Nobody else's view of a profile
                  includes an email: the server never sends it for other people. */}
              {isOwn && viewerEmail && (
                <p className="profile-email">
                  <FaEnvelope aria-hidden="true" />
                  {viewerEmail}
                  <span className="profile-private">Only you can see this</span>
                </p>
              )}
              {profile.homeLabel && (
                <p className="profile-home">
                  <FaLocationDot aria-hidden="true" />
                  <span className="visually-hidden">Home area: </span>
                  {profile.homeLabel}
                </p>
              )}
              {editing ? (
                <>
                  <label className="profile-bio-edit">
                    <span className="visually-hidden">Bio</span>
                    <textarea
                      rows={3}
                      maxLength={BIO_LIMIT}
                      placeholder="Tell players how you like to play"
                      value={draft.bio}
                      onChange={(event) => setDraft({ ...draft, bio: event.target.value })}
                    />
                    <span className="profile-bio-count">{draft.bio.length} / {BIO_LIMIT}</span>
                  </label>
                  <div className="profile-home-edit">
                    <label htmlFor="profile-home" className="profile-field-label">Home location</label>
                    <HomeLocationField id="profile-home" state={home} />
                  </div>
                </>
              ) : (
                <p className="profile-bio">{profile.bio || 'No bio yet.'}</p>
              )}
            </div>
            {isOwn && (
              <div className="profile-actions">
                {editing ? (
                  <>
                    <button type="button" className="btn btn-navy" onClick={saveProfile} disabled={saving}>
                      {saving ? 'Saving…' : 'Save'}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setDraft(null)} disabled={saving}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn btn-outline" onClick={startEditing}>Edit profile</button>
                    <button type="button" className="btn btn-navy" onClick={onLogout} disabled={loggingOut}>
                      {loggingOut ? 'Logging out…' : 'Log out'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
          {saveError && <p className="profile-error" role="alert">{saveError}</p>}

          <section className="profile-section">
            <h2>Sports</h2>
            {editing ? (
              <SportSkillPicker
                value={draft.skills}
                onChange={(skills) => setDraft({ ...draft, skills })}
                showErrors={triedSave}
              />
            ) : profile.sports.length === 0 ? (
              <p className="profile-empty">No sports listed yet.</p>
            ) : (
              <ul className="profile-sports">
                {profile.sports.map(({ sport, skill }) => (
                  <li key={sport}>
                    <SportIcon sport={sport} />
                    <strong>{sport}</strong>
                    <span>· {skill}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <MatchList
            title="Upcoming"
            matches={upcoming}
            emptyMessage="No upcoming games."
            upcoming
            games={games}
            userLocation={userLocation}
            onGameChange={onGameChange}
            onReload={onReload}
            from={tab}
            backLabel={isOwn ? undefined : profile.name}
          />
          <MatchList
            title="Match history"
            matches={history}
            emptyMessage="No matches in history yet."
            upcoming={false}
            games={games}
            from={tab}
            backLabel={isOwn ? undefined : profile.name}
          />
        </>
      )}
    </main>
  )
}

export default function Profile({ viewerId, games = [], ...props }) {
  const { id = String(viewerId) } = useParams()
  return <ProfileView key={id} id={id} isOwn={id === String(viewerId)} games={games} {...props} />
}
