import SportIcon from './SportIcon.jsx'
import { SKILLS } from './filterOptions.js'
import { SPORTS } from './sports.js'

// Pick the sports you play and a skill level for each, as chips (the Filters panel's style).
// Used by Onboarding and the profile editor. `value` maps each picked sport to its skill, or to
// '' while the skill is still unpicked: { Soccer: 'Intermediate', Tennis: '' }.
// `showErrors` marks sports that still need a skill.
function SportSkillPicker({ value, onChange, showErrors = false }) {
  const picked = SPORTS.filter((sport) => Object.hasOwn(value, sport))

  const toggleSport = (sport) => {
    const next = { ...value }
    if (Object.hasOwn(next, sport)) delete next[sport]
    else next[sport] = ''
    onChange(next)
  }

  return (
    <div className="sport-picker">
      <div className="chips" role="group" aria-label="Sports you play">
        {SPORTS.map((sport) => (
          <button
            key={sport}
            type="button"
            className={Object.hasOwn(value, sport) ? 'chip on' : 'chip'}
            aria-pressed={Object.hasOwn(value, sport)}
            onClick={() => toggleSport(sport)}
          >
            <SportIcon sport={sport} />
            {sport}
          </button>
        ))}
      </div>

      {picked.length > 0 && (
        <ul className="sport-picker-skills">
          {picked.map((sport) => (
            <li key={sport}>
              <span className="sport-picker-name">
                <SportIcon sport={sport} />
                {sport}
              </span>
              <div className="chips" role="group" aria-label={`${sport} skill level`}>
                {SKILLS.map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    className={value[sport] === skill ? 'chip on' : 'chip'}
                    aria-pressed={value[sport] === skill}
                    onClick={() => onChange({ ...value, [sport]: skill })}
                  >
                    {skill}
                  </button>
                ))}
              </div>
              {showErrors && !value[sport] && (
                <p className="sport-picker-error" role="alert">Choose a skill level for {sport}.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default SportSkillPicker
