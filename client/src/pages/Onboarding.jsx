import { useEffect, useState } from 'react'
import { api } from '../api.js'
import soccerPitch from '../assets/images/soccer-pitch.svg'
import './Onboarding.css'

const PROFILE_URL = '/api/users/me'
const SPORTS = ['Soccer', 'Basketball', 'Beach volleyball', 'Tennis', 'Ultimate', 'Spikeball']
const SKILLS = ['Beginner', 'Intermediate', 'Advanced', 'All levels']
const BIO_LIMIT = 300

export default function Onboarding({ onCompleted }) {
  const [bio, setBio] = useState('')
  const [skills, setSkills] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false

    api('GET', PROFILE_URL)
      .then(({ user }) => {
        if (cancelled) return
        setBio(user.bio ?? '')
        setSkills(Object.fromEntries(user.sports.map(({ sport, skill }) => [sport, skill])))
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [loadAttempt])

  const selectedSports = SPORTS.filter((sport) => Object.hasOwn(skills, sport))
  const missingSports = submitted && selectedSports.length === 0

  function toggleSport(sport) {
    setSkills((current) => {
      const next = { ...current }
      if (Object.hasOwn(next, sport)) delete next[sport]
      else next[sport] = ''
      return next
    })
  }

  async function save(fields) {
    if (saving) return
    setSaving(true)
    setSaveError('')

    try {
      const { user } = await api('PATCH', PROFILE_URL, {
        ...fields,
        onboardingCompleted: true,
      })
      onCompleted(user)
    } catch (error) {
      setSaveError(error.message)
    } finally {
      setSaving(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    setSaveError('')

    if (!selectedSports.length || selectedSports.some((sport) => !skills[sport])) {
      return
    }

    void save({
      bio: bio.trim(),
      sports: selectedSports.map((sport) => ({ sport, skill: skills[sport] })),
    })
  }

  return (
    <main className="pickup-profile-setup">
      <div className="pickup-profile-setup__brand">pickup</div>
      <h1>Set up profile</h1>

      <div className="pickup-profile-setup__layout">
        <div>
          {loading && <p role="status">Loading your profile…</p>}

          {loadError && (
            <>
              <p role="alert">{loadError}</p>
              <button type="button" onClick={() => {
                setLoadError('')
                setLoading(true)
                setLoadAttempt((attempt) => attempt + 1)
              }}>
                Try again
              </button>
            </>
          )}

          {!loading && !loadError && (
            <form onSubmit={handleSubmit}>
              <fieldset disabled={saving}>
                <label htmlFor="pickup-setup-bio">
                  Bio <span className="pickup-profile-setup__optional">(optional)</span>
                </label>
                <textarea
                  id="pickup-setup-bio"
                  rows={3}
                  maxLength={BIO_LIMIT}
                  placeholder="Tell players how you like to play"
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                />

                <h2 id="pickup-setup-sports">Sports and skill level</h2>
                <div role="group" aria-labelledby="pickup-setup-sports">
                  {SPORTS.map((sport) => {
                    const selected = Object.hasOwn(skills, sport)

                    return (
                      <div className="pickup-profile-setup__card" key={sport}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleSport(sport)}
                        >
                          {sport}
                        </button>

                        {selected && (
                          <>
                            <div className="pickup-profile-setup__skills"
                              role="group" aria-label={`${sport} skill level`}>
                              {SKILLS.map((skill) => (
                                <button
                                  key={skill}
                                  type="button"
                                  aria-pressed={skills[sport] === skill}
                                  onClick={() => setSkills((current) => ({
                                    ...current,
                                    [sport]: skill,
                                  }))}
                                >
                                  {skill}
                                </button>
                              ))}
                            </div>
                            {submitted && !skills[sport] && (
                              <p role="alert">Choose a skill level for {sport}.</p>
                            )}
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
                {missingSports && <p role="alert">Choose at least one sport.</p>}

                <div className="pickup-profile-setup__actions">
                  <button type="submit">{saving ? 'Saving…' : 'Continue'}</button>
                  <button type="button" onClick={() => void save({})}>
                    Skip for now
                  </button>
                </div>
              </fieldset>

              {saving && <p role="status">Saving your profile…</p>}
              {saveError && <p role="alert">{saveError}</p>}
            </form>
          )}
        </div>

        <img className="pickup-profile-setup__court" src={soccerPitch} alt="" />
      </div>
    </main>
  )
}