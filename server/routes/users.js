import { Router } from 'express'
import db, { client } from '../prisma/db.js'
import { profileUser, validateProfilePatch } from '../services/users.js'
import { requireSameOrigin } from '../services/middleware.js'
const router = Router()

function parseUserId(value) {
    if (!/^[1-9]\d*$/.test(value)) return null
    const id = Number(value)
    return id <= 2_147_483_647 ? id : null
}

function requireProfileSession(req, res, next) {
    if (!req.session?.userId) {
        return res.status(401).json({ error: 'Sign in to view profiles.' })
    }
    res.set('Cache-Control', 'no-store')
    next()
}

router.param('id', async (req, res, next, value) => {
    const id = parseUserId(value)
    const user = id && await db.User.where({ id }).select('id').first()
    if (!user) return res.status(404).json({ error: 'User not found.' })

    req.user = user
    next()
})

function userWithGames(id) {
    return db.User.where({ id })
        .include('ownedGames')
        .include('joinedGames', (memberships) => memberships.include('game'))
}

function newestFirst(a, b) {
    return b.time.getTime() - a.time.getTime() || b.id - a.id
}

function matchHistory(user) {
    const matches = new Map()

    for (const { game } of user.joinedGames) {
        if (game) matches.set(game.id, { ...game, role: 'Joined' })
    }
    for (const game of user.ownedGames) {
        matches.set(game.id, { ...game, role: 'Hosted' })
    }

    return [...matches.values()].sort(newestFirst).map((game) => ({
        id: game.id,
        sport: game.sport,
        title: game.title ?? `${game.sport} at ${game.place}`,
        place: game.place,
        time: game.time,
        status: game.status,
        role: game.role,
    }))
}

function readUserGames(kind) {
    return async (req, res) => {
        const id = parseUserId(req.params.profileId)
        const user = id && await userWithGames(id).first()
        if (!user) return res.status(404).json({ error: 'User not found.' })

        const games = {
            owned: [...user.ownedGames].sort(newestFirst),
            joined: user.joinedGames.map(({ game }) => game).filter(Boolean).sort(newestFirst),
        }

        return res.json(kind ? games[kind] : games)
    }
}

///////////
// WRITE //
///////////
router.post('/', async (req, res, next) => {
    const { email, name } = req.body

    if (!email) return res.status(400).json({ error: 'Email is required to create a user'})
    if (!name) return res.status(400).json({ error: 'Name is required to create a user'})

    const user = await db.User.create({ email, name })

    res.status(201).json(user)
})

router.patch('/me', requireSameOrigin, async (req, res) => {
    const userID = req.session?.userId
    if (!userID) return res.status(401).json({ error: 'Not signed in' })
    
    const { patch, sports, error } = validateProfilePatch(req.body)
    if (error) return res.status(400).json({ error })
    
    const user = await client.transaction(async (tx) => {
        const { User, UserSport } = tx.orm.public
        const signedInUser = User.where({ id: userID })

        const existingUser = await signedInUser.forNoKeyUpdate().first()
        if (!existingUser) return null

        if (Object.keys(patch).length > 0) {
            await signedInUser.update(patch)
        }

        if (sports !== undefined) {
            await UserSport.where({ userId: userID }).deleteAll()
            for (const { sport, skill } of sports) {
                await UserSport.create({ userId: userID, sport, skill })
            }
        }

        return signedInUser.include('sports').first()
    })

    if (!user) return res.status(401).json({ error: 'Not signed in' })

    res.set('Cache-Control', 'no-store')
    return res.json({ user: profileUser(user) })
})

router.delete('/:id', async (req, res, next) => {
    await db.User.delete({id: req.user.id})
    res.status(200).json({ message: `User ${req.user.id} successfully deleted` })
})

//////////
// READ //
//////////
router.get('/me', async (req, res) => {
    const userID = req.session?.userId
    if (!userID) return res.status(401).json({ error: 'Not signed in' })
    
    const user = await db.User.where({ id: userID }).include('sports').first()
    if (!user) return res.status(401).json({ error: 'Not signed in' })
    
    res.set('Cache-control', 'no-cache')
    return res.json({ user: profileUser(user) })
})

router.get('/:profileId/games/owned', requireProfileSession, readUserGames('owned'))
router.get('/:profileId/games/joined', requireProfileSession, readUserGames('joined'))
router.get('/:profileId/games', requireProfileSession, readUserGames())

router.get('/:profileId', requireProfileSession, async (req, res) => {
    const id = parseUserId(req.params.profileId)
    const user = id && await userWithGames(id)
        .select('id', 'name', 'bio', 'homeLabel')
        .include('sports')
        .first()

    if (!user) return res.status(404).json({ error: 'User not found.' })


    return res.json({
        id: user.id,
        name: user.name,
        bio: user.bio,
        // Only the area's name ("Westwood, Los Angeles"), never the saved coordinates.
        homeLabel: user.homeLabel,
        sports: user.sports.map(({ sport, skill }) => ({ sport, skill })),
        history: matchHistory(user),
    })
})

router.get('/', async (req, res, next) => {
    res.json(await db.User.select('id', 'name').all())
})

export default router
