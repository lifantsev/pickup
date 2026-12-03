import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StateBox from '../StateBox.jsx'
import './Profile.css'

const matchDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles',
  dateStyle: 'medium',
  timeStyle: 'short',
})

function MatchList({ title, matches, emptyMessage, upcoming = false }) {
  return (
    <section className="pickup-player-profile__section">
      <h2>{title}</h2>
      {matches.length === 0 ? (
        <StateBox message={emptyMessage} />
      ) : (
        <ul className="pickup-player-profile__matches">
          {matches.map((match) => (
            <li key={match.id} className="pickup-player-profile__match">
              <time dateTime={match.time}>{matchDate.format(new Date(match.time))}</time>
              <strong className="pickup-player-profile__sport">{match.sport}</strong>
              <div>
                <Link to={`/games/${match.id}`}>{match.title}</Link>
                <div className="pickup-player-profile__place">{match.place}</div>
              </div>
              <div className="pickup-player-profile__labels">
                <span className="pickup-player-profile__tag">{match.role}</span>
                {match.status === 'canceled' && (
                  <span className="pickup-player-profile__tag pickup-player-profile__tag--canceled">
                    Canceled
                  </span>
                )}
                {upcoming && <span className="pickup-player-profile__tag">Upcoming</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ProfileView({ id, isOwn, onLogout, loggingOut, logoutError }) {
  const [state, setState] = useState({ status: 'loading' })
  // Bumping this loads the profile again.
  const [loadAttempt, setLoadAttempt] = useState(0)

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
  }, [id, loadAttempt])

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

  const initials = profile?.name.trim().split(/\s+/).slice(0, 2)
    .map((part) => part[0]).join('').toUpperCase()

  return (
    <main className="pickup-player-profile">
      <div className="pickup-player-profile__header">
        <h1>Profile</h1>
        {isOwn && (
          <button type="button" onClick={onLogout} disabled={loggingOut}>
            {loggingOut ? 'Logging out…' : 'Log out'}
          </button>
        )}
      </div>

      {isOwn && logoutError && <p className="state-message bad" role="alert">{logoutError}</p>}
      {state.status === 'loading' && <StateBox kind="loading" message="Loading profile…" />}
      {state.status === 'missing' && (
        <StateBox message="Profile not found.">
          <Link className="state-button" to="/discover">Back to games</Link>
        </StateBox>
      )}
      {state.status === 'error' && (
        <StateBox kind="error" message={state.message}>
          <button type="button" className="state-button" onClick={() => {
            setState({ status: 'loading' })
            setLoadAttempt((attempt) => attempt + 1)
          }}>
            Try again
          </button>
        </StateBox>
      )}

      {profile && (
        <>
          <div className="pickup-player-profile__banner" aria-hidden="true" />
          <div className="pickup-player-profile__identity">
            <span className="pickup-player-profile__avatar" aria-hidden="true">
              {initials}
            </span>
            <div>
              <h2>{profile.name}</h2>
              <p>{profile.bio || 'No bio yet.'}</p>
            </div>
          </div>

          <section className="pickup-player-profile__section">
            <h2>Sports</h2>
            {profile.sports.length === 0 ? (
              <StateBox message="No sports listed yet." />
            ) : (
              <ul className="pickup-player-profile__sports">
                {profile.sports.map(({ sport, skill }) => (
                  <li key={sport}><strong>{sport}</strong> · {skill}</li>
                ))}
              </ul>
            )}
          </section>

          <MatchList title="Upcoming" matches={upcoming} emptyMessage="No upcoming games." upcoming />
          <MatchList title="Match history" matches={history} emptyMessage="No matches in history yet." />
        </>
      )}
    </main>
  )
}

export default function Profile({ viewerId, ...props }) {
  const { id = String(viewerId) } = useParams()
  return <ProfileView key={id} id={id} isOwn={id === String(viewerId)} {...props} />
}
