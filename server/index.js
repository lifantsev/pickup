import express from 'express'
import { sessionMiddleware } from './session.js'
import authRouter from './routes/auth.js'
import gamesRouter from './routes/games.js'
import usersRouter from './routes/users.js'
import gameDetailsRouter from './routes/gameDetails.js'
import { meRouter } from './routes/me.js'
import { locationsRouter } from './routes/locations.js'
import { upgradeDatabase } from './db/upgrade.js'
import { refreshSampleData } from './db/sample/load.js'
import { sameOriginWrites } from './services/middleware.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())
app.use(sessionMiddleware)
// Every request that changes data must come from our own site (see services/middleware.js).
app.use(sameOriginWrites)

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
