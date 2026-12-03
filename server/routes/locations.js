// GET and POST /locations, used by the Game Details host form and the create-game page.
import { Router } from 'express'
import db from '../prisma/db.js'

export const locationsRouter = Router()

// GET /locations
// Every place a game can be held, for the host's edit form.
locationsRouter.get('/', async (req, res, next) => {
  try {
    const rows = await db.Location.orderBy((l) => l.name.asc()).all()
    res.json(rows.map((l) => ({ id: l.id, name: l.name, address: l.address })))
  } catch (err) {
    next(err)
  }
})

// POST /locations  { name, address?, lat, lng }
// Adds a new location, e.g. when the create-game form's "Add new" option is used.
// The caller is expected to have already geocoded the address into lat/lng.
locationsRouter.post('/', async (req, res, next) => {
  try {
    if (!req.session?.userId) return res.status(401).json({ error: 'Please sign in to add a venue.' })
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : ''
    const { lat, lng } = req.body ?? {}
    if (!name) return res.status(400).json({ error: 'name is required' })
    if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng))
      return res.status(400).json({ error: 'lat and lng are required numbers' })

    const location = await db.Location.create({
      name,
      address: address || null,
      lat,
      lng,
    })
    res.status(201).json({ id: location.id, name: location.name, address: location.address, lat: location.lat, lng: location.lng })
  } catch (err) {
    next(err)
  }
})
