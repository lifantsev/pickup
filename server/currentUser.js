import db from './prisma/db.js'

// Fallback for development: the user with this email, if there is one, when nobody is signed in. The
// sample data no longer creates it.
export const CURRENT_USER_EMAIL = 'sophia@sportsmeet.test'

// The id of the user making this request: the signed-in user (req.session.userId, set by
// routes/auth.js) or else the fallback user. Null if neither exists.
export async function currentUserId(req) {
  if (req?.session?.userId) return req.session.userId
  const user = await db.User.where({ email: CURRENT_USER_EMAIL }).first()
  return user?.id ?? null
}
