// GET /me, used by the Game Details page.
import { Router } from 'express'
import db from '../prisma/db.js'
import { currentUserId } from '../currentUser.js'

export const meRouter = Router()

// GET /me
// The signed-in user (with their own home coordinates), or 401 when nobody is signed in.
meRouter.get('/', async (req, res, next) => {
  try {
    const id = await currentUserId(req)
    if (id === null) return res.status(401).json({ error: 'Please sign in.' })
    res.set('Cache-Control', 'no-store')
    const user = await db.User.where({ id }).include('sports').first()
    if (!user) return res.status(404).json({ error: 'User not found. Please sign in again.' })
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
