// Adds demo games for the next seven days and links games to locations with coordinates.
// Usage: npm run db:demo-games
//
// Never deletes or edits anything except to fill in a game's missing locationId, and is safe to run
// again: existing locations and games are skipped, so a later run only tops up the coming days.
import db, { client } from '../prisma/db.js'

// Coordinates for the first five come from Google's geocoder (Dec 2026); the rest are approximate.
const LOCATIONS = [
  { name: 'Pauley Pavilion Courts', address: '301 Westwood Plaza, Los Angeles, CA 90095', lat: 34.0703, lng: -118.4469 },
  { name: 'Drake Stadium Fields', address: '340 Charles E. Young Dr N, Los Angeles, CA 90095', lat: 34.072, lng: -118.4485 },
  { name: 'Sunset Rec', address: '111 Easton Dr, Los Angeles, CA 90095', lat: 34.0747, lng: -118.4516 },
  { name: 'Westwood Park', address: '1350 S Sepulveda Blvd, Los Angeles, CA 90025', lat: 34.0534, lng: -118.4484 },
  { name: 'Santa Monica Beach Courts', address: 'Ocean Front Walk, Santa Monica, CA 90401', lat: 34.0079, lng: -118.4964 },
  { name: 'IM Field', lat: 34.0718, lng: -118.4465 },
  { name: 'Rec Center Court 1', lat: 34.0712, lng: -118.4455 },
  { name: 'Rec Center Court 2', lat: 34.0712, lng: -118.4455 },
  { name: 'South Campus Sand Courts', lat: 34.0665, lng: -118.4435 },
  { name: 'North Turf Field', lat: 34.075, lng: -118.443 },
]

// Added once per day. Two share the 6 PM hour so the distance ranking shows.
const DAILY_GAMES = [
  { sport: 'Basketball', title: '[Demo] Lunch Runs', place: 'Rec Center Court 1', skill: 'All levels', at: [12, 0], maxPlayers: 10 },
  { sport: 'Basketball', title: '[Demo] 5v5 at Pauley', place: 'Pauley Pavilion Courts', skill: 'Intermediate', at: [18, 30], maxPlayers: 10 },
  { sport: 'Beach volleyball', title: '[Demo] Beach Doubles', place: 'Santa Monica Beach Courts', skill: 'Beginner', at: [18, 0], maxPlayers: 4 },
  { sport: 'Soccer', title: '[Demo] Night Soccer', place: 'Drake Stadium Fields', skill: 'All levels', at: [20, 0], maxPlayers: 14 },
  { sport: 'Beach volleyball', title: '[Demo] Two-Person Rally', place: 'Sunset Rec', skill: 'All levels', at: [20, 30], maxPlayers: 2, full: true },
]

const DAYS = 7

const ensureUser = async (orm, email, name) =>
  (await orm.User.where({ email }).first()) ?? (await orm.User.create({ email, name }))

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to add demo games in production.')
  process.exit(1)
}

try {
  // One transaction: either everything is added or nothing is.
  const added = await client.transaction(async (tx) => {
    const orm = tx.orm.public
    const counts = { locations: 0, linked: 0, games: 0 }
    const host = await ensureUser(orm, 'demo-host-navigation@sportsmeet.test', 'Demo Host')
    const player = await ensureUser(orm, 'demo-player-navigation@sportsmeet.test', 'Demo Player')

    const locationIds = new Map()
    for (const location of LOCATIONS) {
      let row = await orm.Location.where({ name: location.name }).first()
      if (!row) {
        row = await orm.Location.create({ ...location, address: location.address ?? null })
        counts.locations++
      }
      locationIds.set(location.name, row.id)
    }

    for (const game of await orm.Game.where({ locationId: null }).all()) {
      const locationId = locationIds.get(game.place)
      if (!locationId) continue
      await orm.Game.where({ id: game.id }).update({ locationId })
      counts.linked++
    }

    for (let day = 0; day < DAYS; day++) {
      for (const { at, full, ...fields } of DAILY_GAMES) {
        const time = new Date()
        time.setDate(time.getDate() + day)
        time.setHours(at[0], at[1], 0, 0)
        if (time <= new Date()) continue
        if (await orm.Game.where({ ownerId: host.id, title: fields.title, time }).first()) continue

        const game = await orm.Game.create({
          ...fields,
          time,
          ownerId: host.id,
          locationId: locationIds.get(fields.place),
          durationMin: 90,
        })
        if (full) await orm.GameParticipant.create({ gameId: game.id, userId: player.id })
        counts.games++
      }
    }
    return counts
  })
  console.log(`Added ${added.locations} locations and ${added.games} games; linked ${added.linked} existing games to a location.`)
} finally {
  await client.close()
}
