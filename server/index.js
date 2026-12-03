import express from 'express'
import { sessionMiddleware } from './session.js'
import authRouter from './routes/auth.js'
import gamesRouter from './routes/games.js'
import usersRouter from './routes/users.js'
import gameDetailsRouter from './routes/gameDetails.js'
import { meRouter } from './routes/me.js'
import { locationsRouter } from './routes/locations.js'
import db from './prisma/db.js'
import { upgradeDatabase } from './db/upgrade.js'
import { refreshSampleData } from './db/sample/load.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())
app.use(sessionMiddleware)

app.get('/health', (req, res) => {
    res.json({ ok: true })
})

app.use('/auth', authRouter)
app.use('/games', gamesRouter)
app.use('/users', usersRouter)

// Game Details page. These have their own paths so they don't collide with the /games and /users
// routes above. The client reaches them as /api/game-details, /api/me and /api/locations.
app.use('/game-details', gameDetailsRouter)
app.use('/me', meRouter)
app.use('/locations', locationsRouter)

app.put('/resetdb', async (req, res, next) => {
    try {
        await db.GameParticipant.where({}).deleteAll()
        await db.Game.where({}).deleteAll()
        await db.User.where({}).deleteAll()

        const alice = await db.User.create({
            email: 'alice@sportsmeet.test',
            name: 'Alice Organizer'
        })

        const bob = await db.User.create({
            email: 'bob@sportsmeet.test',
            name: 'Bob Player'
        })

        const game = await db.Game.create({
            sport: 'soccer',
            place: 'IM Field',
            time: new Date('2026-11-20T17:30:00Z'),
            ownerId: alice.id,
        })

        await db.GameParticipant.create({
            userId: bob.id,
            gameId: game.id,
        })

        res.json({
            success: true,
            message: 'Database reset and seeded successfully',
        })
    } catch (err) {
        next(err)
    }
})

// Add any columns an older local database is missing (see db/upgrade.js) before taking requests.
try {
    await upgradeDatabase()
} catch (err) {
    console.error(`The database isn't ready: ${err.message}`)
    console.error('Check that PostgreSQL is running, then create the tables with: npx prisma db init')
    process.exit(1)
}

// Add any sample people and games that are missing, and keep the coming two weeks filled.
await refreshSampleData()
setInterval(refreshSampleData, 6 * 60 * 60 * 1000).unref()

app.listen(PORT, () => {
    console.log(`API listening on http://localhost:${PORT}`)
})
