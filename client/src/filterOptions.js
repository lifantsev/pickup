import { OTHER_SPORT, isOtherSport } from './sports.js'
export const SKILLS = ['All levels', 'Beginner', 'Intermediate', 'Advanced']
export const RADII_MI = [1, 3, 5, 10, 25]

const clean = (text) => String(text ?? '').trim().toLowerCase()

// Case doesn't matter. Nothing selected means any sport.
// "Other" matches any sport that isn't one of the standard ones (see sports.js).
export const matchesSport = (game, sports) =>
  sports.size === 0
  || [...sports].some((sport) => clean(sport) === clean(game.sport) || (sport === OTHER_SPORT && isOtherSport(game.sport)))

// "All levels" games are open to everyone, so they match whichever level is selected.
export const matchesSkill = (game, skills) =>
  skills.size === 0 || clean(game.skill) === 'all levels' || [...skills].some((skill) => clean(skill) === clean(game.skill))

// With a radius set, games at an unknown distance are left out.
export const matchesRadius = (miles, radius) => radius === null || (miles !== null && miles <= radius)
