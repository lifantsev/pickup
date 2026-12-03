import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import StateBox from '../StateBox.jsx'
import HomeLocationField from '../HomeLocationField.jsx'
import SportIcon from '../SportIcon.jsx'
import { SPORTS } from '../sports.js'
import { useHomeLocation } from '../useHomeLocation.js'
import './Onboarding.css'

const PROFILE_URL = '/api/users/me'
const SKILLS = ['Beginner', 'Intermediate', 'Advanced', 'All levels']
const BIO_LIMIT = 300

export default function Onboarding({ onCompleted }) {
  const formRef = useRef(null)
  const [bio, setBio] = useState('')
  const [skills, setSkills] = useState({})
  const home = useHomeLocation()
  const chooseHome = useRef(home.choose)
  const [loading, setLoading] = useState(true)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [submitCount, setSubmitCount] = useState(0)
  const submitted = submitCount > 0
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false

    api('GET', PROFILE_URL)
      .then(({ user }) => {
        if (cancelled) return
        setBio(user.bio ?? '')
        chooseHome.current(user.homeLocation ?? null)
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

  async function save(fields, withHome = false) {
    if (saving) return
    setSaving(true)
    setSaveError('')

    try {
      const homeLocation = withHome ? await home.resolve() : undefined
      if (withHome && homeLocation === undefined) return // the field says what's wrong
      const { user } = await api('PATCH', PROFILE_URL, {
        ...fields,
        ...(withHome ? { homeLocation } : {}),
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
    setSubmitCount((count) => count + 1)
    setSaveError('')

    if (!selectedSports.length || selectedSports.some((sport) => !skills[sport])) {
      return
    }

    void save({
      bio: bio.trim(),
      sports: selectedSports.map((sport) => ({ sport, skill: skills[sport] })),
    }, true)
  }

  // After a failed submit, move to the first choice that needs making.
  useEffect(() => {
    if (submitCount === 0) return
    formRef.current?.querySelector('[data-invalid] button')?.focus()
  }, [submitCount])

  return (
    <main className="setup-page">
      <div className="setup-brand">pickup</div>

      <div className="setup-content">
        <h1>Set up profile</h1>

        {loading && <StateBox kind="loading" message="Loading your profile…" />}

        {loadError && (
          <StateBox kind="error" message={loadError}>
            <button type="button" className="state-button" onClick={() => {
              setLoadError('')
              setLoading(true)
              setLoadAttempt((attempt) => attempt + 1)
            }}>
              Try again
            </button>
          </StateBox>
        )}

        {!loading && !loadError && (
          <form ref={formRef} onSubmit={handleSubmit}>
            <fieldset disabled={saving}>
              <div className="setup-section">
                <label className="setup-heading" htmlFor="setup-bio">
                  Bio <span className="setup-optional">(optional)</span>
                </label>
                <textarea
                  id="setup-bio"
                  rows={3}
                  maxLength={BIO_LIMIT}
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                />
              </div>

              <div className="setup-section">
                <label className="setup-heading" htmlFor="setup-home">
                  Home location <span className="setup-optional">(optional)</span>
                </label>
                <HomeLocationField id="setup-home" state={home} />
              </div>

              <div
                className="setup-section"
                role="group"
                aria-labelledby="setup-sports"
                data-invalid={missingSports ? true : undefined}
              >
                <h2 className="setup-heading" id="setup-sports">Sports</h2>
                <ul className="setup-sports">
                  {SPORTS.map((sport) => (
                    <li key={sport}>
                      <button
                        type="button"
                        className="setup-tile"
                        aria-pressed={Object.hasOwn(skills, sport)}
                        onClick={() => toggleSport(sport)}
                      >
                        <SportIcon sport={sport} size={18} />
                        {sport}
                      </button>
                    </li>
                  ))}
                </ul>
                {missingSports && <p className="state-message bad" role="alert">Choose at least one sport.</p>}
              </div>

              {selectedSports.length > 0 && (
                <div className="setup-section">
                  <h2 className="setup-heading">Skill level</h2>
                  {selectedSports.map((sport) => {
                    const missing = submitted && !skills[sport]

                    return (
                      <div
                        key={sport}
                        className="setup-skill"
                        role="group"
                        aria-label={`${sport} skill level`}
                        data-invalid={missing ? true : undefined}
                      >
                        <h3><SportIcon sport={sport} size={18} /> {sport}</h3>
                        <div className="setup-tiles setup-levels">
                          {SKILLS.map((skill) => (
                            <button
                              key={skill}
                              type="button"
                              className="setup-tile"
                              aria-pressed={skills[sport] === skill}
                              onClick={() => setSkills((current) => ({ ...current, [sport]: skill }))}
                            >
                              {skill}
                            </button>
                          ))}
                        </div>
                        {missing && (
                          <p className="state-message bad" role="alert">Choose a skill level for {sport}.</p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {saveError && <p className="state-message bad" role="alert">{saveError}</p>}
              <div className="setup-actions">
                <button type="submit" className="setup-submit">{saving ? 'Saving…' : 'Continue'}</button>
                <button type="button" className="setup-skip" onClick={() => void save({})}>
                  Skip for now
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </div>
    </main>
  )
}
