import { Router } from 'express'
import db from '../prisma/db.js'
import { currentUserId } from '../currentUser.js'
const router = Router()

async function getgame(idStr, include) {
    const id = Number(idStr)

    let game
    if (include != '') [game] = await db.Game.where({id}).include(include).all()
    else               [game] = await db.Game.where({id}).all()

    if (!game) return null

    return game
}

router.param('id', async (req, res, next, idStr) => {
    try {
        const game = await getgame(idStr, '')
        if (!game) return res.status(404).json({ error: "No game with id "+idStr+" exists" })
        req.game = game
        next()
    } catch (err) { next(err) }
})

router.param('id_part', async (req, res, next, idStr) => {
    try {
        const game = await getgame(idStr, 'participants')
        if (!game) return res.status(404).json({ error: "No game with id "+idStr+" exists" })
        req.game = game
        next()
    } catch (err) { next(err) }
})

router.param('id_own', async (req, res, next, idStr) => {
    try {
        const game = await getgame(idStr, 'owner')
        if (!game) return res.status(404).json({ error: "No game with id "+idStr+" exists" })
        req.game = game
        next()
    } catch (err) { next(err) }
})

///////////
// WRITE //
///////////
router.post('/:id/participants', async (req, res, next) => {
    const { userId } = req.body
    if (!userId) 
        return res.status(400).json({ error: 'Required field `userId` is missing'})

    const [user] = await db.User.where({id: Number(userId)}).include('ownedGames').include('joinedGames').all()
    if (!user)
        return res.status(404).json({ error: "Invalid userId. User with id "+userId+" doesn't exist" })

    console.log(req.game.id)
    console.log(user)
    if (user.joinedGames.some(g => g.gameId == req.game.id).length > 0)
        return res.status(409).json({ error: "User is already participating in this game" })

    if (user.ownedGames.some(g => g.id == req.game.id).length > 0)
        return res.status(409).json({ error: "User owns this game, cannot join as a participant" })

    const participation = await db.GameParticipant.create({ userId: user.id, gameId: req.game.id })
    res.status(201).json(participation)
})

router.post('/', async (req, res, next) => {
    const { sport, place, time, ownerId, title, skill, maxPlayers } = req.body
    if (!sport || !place || !time || !ownerId) 
        return res.status(400).json({ error: 'One of required fields for game creation is missing: sport, place, time, ownerId'})

    if (title != null && (typeof title !== 'string' || !title.trim()))
        return res.status(400).json({ error: 'Title must be a non-empty string' })
    if (skill !== undefined && (typeof skill !== 'string' || !skill.trim()))
        return res.status(400).json({ error: 'Skill must be a non-empty string' })
    if (maxPlayers !== undefined && (!Number.isInteger(maxPlayers) || maxPlayers < 1 || maxPlayers > 2_147_483_647))
        return res.status(400).json({ error: 'maxPlayers must be a positive 32-bit integer' })
    const parsedTime = new Date(time)
    if (isNaN(parsedTime.getTime()))
        return res.status(400).json({ error: 'Invalid time format. Use ISO 8601 (ie 2026-11-20T17:30:00Z)' })

    const [owner] = await db.User.where({id: ownerId}).all()
    if (!owner)
        return res.status(404).json({ error: "Invalid ownerId. User with id "+ownerId+" doesn't exist" })

    const game = await db.Game.create({
        sport,
        place,
        time: parsedTime,
        ownerId: Number(ownerId),
        ...(title != null ? { title: title.trim() } : {}),
        ...(skill !== undefined ? { skill: skill.trim() } : {}),
        ...(maxPlayers !== undefined ? { maxPlayers } : {}),
    })

    res.status(201).json(game)
})

//////////
// READ //
//////////
router.get('/:id_part/participants', async (req, res, next) => {
    res.json(await Promise.all(req.game.participants.map(async p => 
        (await db.User.where({id: p.userId}).all())[0])))
})

router.get('/:id_own/owner', async (req, res, next) => {
    res.json(req.game.owner)
})

router.get('/:id', async (req, res, next) => {
    res.json(req.game)
})

router.get('/', async (req, res, next) => {
    try {
        const me = await currentUserId(req)
        const games = await db.Game.include('participants').include('location').all()
        const waiting = me === null ? [] : await db.WaitlistEntry.where({ userId: me }).all()
        const waitingIds = new Set(waiting.map(w => w.gameId))

        // The current user's place in a game: host, joined, waitlisted or none
        const viewerStatus = (game) => {
            if (me === null) return 'none'
            if (game.ownerId === me) return 'host'
            if (game.participants.some(p => p.userId === me)) return 'joined'
            return waitingIds.has(game.id) ? 'waitlisted' : 'none'
        }

        // Names for the player bubbles on the cards: host first, then players in the order they
        // joined. One query for every game's players, instead of one per game.
        const rosterIds = (game) => [
            game.ownerId,
            ...[...game.participants]
                .sort((a, b) => new Date(a.joinedAt) - new Date(b.joinedAt))
                .map((p) => p.userId),
        ]
        const allIds = [...new Set(games.flatMap(rosterIds))]
        const users = allIds.length ? await db.User.where((u) => u.id.in(allIds)).all() : []
        const namesById = new Map(users.map((u) => [u.id, u.name]))

        res.json(games.map(({ participants, ...game }) => ({
            ...game,
            playerCount: participants.length + 1,
            // Only id and name, nothing else about the user.
            players: rosterIds({ ...game, participants })
                .filter((id) => namesById.has(id))
                .map((id) => ({ id, name: namesById.get(id) })),
            viewerStatus: viewerStatus({ ...game, participants })
        })))
    } catch (err) { next(err) }
})

export default router
