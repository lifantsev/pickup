import db from '../prisma/db.js'

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    onboardingCompleted: user.onboardingCompleted
  }
}

export function profileUser(user) {
  return {
    ...publicUser(user),
    bio: user.bio,
    sports: user.sports.map(({ sport, skill }) => ({ sport, skill })),
  }
}

const PROFILE_FIELDS = new Set(['bio', 'sports', 'onboardingCompleted'])
// Same list games use (routes/gameDetails.js and client/src/sports.js).
const SPORTS = new Set([
  'Soccer', 'Basketball', 'Beach volleyball', 'Tennis', 'Pickleball', 'Badminton',
  'Table tennis', 'Flag football', 'Ultimate', 'Baseball', 'Spikeball',
])
const SKILLS = new Set(['All levels', 'Beginner', 'Intermediate', 'Advanced'])
const MAX_BIO_LENGTH = 300

export function validateProfilePatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Send a JSON object with profile fields.' }
  }

  const fields = Object.keys(body)
  if (fields.length === 0) {
    return { error: 'Send at least one profile field.' }
  }

  const unknownField = fields.find((field) => !PROFILE_FIELDS.has(field))
  if (unknownField !== undefined) {
    return { error: `Unsupported profile field "${unknownField}".` }
  }

  const patch = {}

  if (Object.hasOwn(body, 'bio')) {
    if (typeof body.bio !== 'string') {
      return { error: 'Bio must be a string.' }
    }

    const bio = body.bio.trim()
    if (bio.length > MAX_BIO_LENGTH) {
      return { error: `Bio must be ${MAX_BIO_LENGTH} characters or fewer.` }
    }
    patch.bio = bio
  }

  if (Object.hasOwn(body, 'onboardingCompleted')) {
    if (body.onboardingCompleted !== true) {
      return { error: 'Send true to mark onboarding complete.' }
    }
    patch.onboardingCompleted = true
  }

  let sports
  if (Object.hasOwn(body, 'sports')) {
    if (!Array.isArray(body.sports)) {
      return { error: 'Sports must be an array of sport and skill pairs.' }
    }

    sports = []
    const seen = new Set()
    for (const entry of body.sports) {
      if (!entry || !SPORTS.has(entry.sport) || !SKILLS.has(entry.skill)) {
        return { error: 'Each sport must have a supported sport and skill.' }
      }
      if (seen.has(entry.sport)) {
        return { error: `Choose one skill level for ${entry.sport}.` }
      }

      seen.add(entry.sport)
      sports.push({ sport: entry.sport, skill: entry.skill })
    }
  }

  return { patch, sports }
}

export class EmailConflictError extends Error {
  constructor(message = 'Email already belongs to another user') {
    super(message)
    this.name = 'EmailConflictError'
  }
}

export async function findOrCreateGoogleUser({ sub, email, name }) {
  // 1. look up by googleSub
    const user = await db.User.where({ googleSub: sub }).first()
    if (user) return { user, created: false }
  // 2. if none, try to create
  try {
    const newUser = await db.User.create({ email, name, googleSub: sub })
    return { user: newUser, created: true }
  // 3. on unique-violation: re-query by sub (race) or throw EmailConflictError (email taken)
  // return { user, created }
  } catch (err) {
    if (err.sqlState !== '23505') throw err

    const user = await db.User.where({ googleSub: sub }).first()
    if (user) return { user, created: false }

    const userEmail = await db.User.where({ email }).first()
    if (userEmail) throw new EmailConflictError()

    throw err
  }
}

export async function getUserByID(id) {
  return db.User.where({ id }).first() 
}

export async function getUserByEmail(email) {
  return db.User.where({ email }).first()
}

// Creates an email + password account. Throws EmailConflictError if the email is already used.
export async function createPasswordUser({ email, name, passwordHash }) {
  try {
    return await db.User.create({ email, name, passwordHash })
  } catch (err) {
    if (err.sqlState === '23505') throw new EmailConflictError('An account with that email already exists')
    throw err
  }
}
