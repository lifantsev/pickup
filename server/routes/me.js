// GET /me, used by the Game Details page.
import { Router } from 'express'
import db from '../prisma/db.js'
import { currentUserId } from '../currentUser.js'

export const meRouter = Router()

// GET /me
// The signed-in user, or the sample user when nobody is signed in (see currentUser.js).
meRouter.get('/', async (req, res, next) => {
  try {
    const id = await currentUserId(req)
    const user = id && (await db.User.where({ id }).include('sports').first())
    if (!user) return res.status(404).json({ error: 'User not found. Run `npm run db:seed` in server/.' })
    res.json({
      id: user.id,
      name: user.name,
      bio: user.bio,
      homeLocation: user.homeLat == null ? null : { label: user.homeLabel, lat: user.homeLat, lng: user.homeLng },
      sports: user.sports.map((s) => ({ sport: s.sport, skill: s.skill })),
    })
  } catch (err) {
    next(err)
  }
})
