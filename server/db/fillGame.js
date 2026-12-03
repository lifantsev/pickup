// Adds fake players to a game you created, so editing it and its details page can be tried with a
// roster. The fake players have no password, so nobody can sign in as them.
// Usage: npm run db:fill-game -- <game id or URL> [--players N]
//
// Fills every open spot, or with --players tops the game up to N fake players. Removes nobody, and is
// safe to run again: fake players already in the game count toward N.
import { parseArgs } from 'node:util'
import { client } from '../prisma/db.js'

const USAGE = `Usage: npm run db:fill-game -- <game id or URL> [--players N]

  npm run db:fill-game -- 57                                fill every open spot
  npm run db:fill-game -- http://localhost:5173/games/57    the same, with the page's URL
  npm run db:fill-game -- 57 --players 4                    have 4 fake players in the game`

// The largest --players, matching the edit form's player limit.
const MAX_COUNT = 30
// Creating a game allows a huge player limit, so don't fill one without asking.
const MAX_FILL = 60
const MAX_INT = 2_147_483_647

const NAMES = [
  'Maya Chen', 'Jordan Reyes', 'Priya Patel', 'Marcus Hill', 'Elena Torres', 'Kenji Sato',
  'Amara Okafor', 'Liam Murphy', 'Sofia Rossi', 'Dev Sharma', 'Hannah Kim', 'Omar Haddad',
  'Chloe Nguyen', 'Mateo Garcia', 'Zoe Williams', 'Ethan Park', 'Layla Ahmed', 'Noah Fischer',
  'Grace Lin', 'Diego Morales', 'Nina Kowalski', 'Tyler Brooks', 'Aisha Khan', 'Lucas Silva',
]
const SKILLS = ['Beginner', 'Intermediate', 'Advanced']

// A mistake in how the script was called, as opposed to a game that can't be filled.
class UsageError extends Error {}

function readArgs() {
  let parsed
  try {
    parsed = parseArgs({ allowPositionals: true, options: { players: { type: 'string' } } })
  } catch (err) {
    throw new UsageError(err.message)
  }
  const { positionals, values } = parsed
  if (positionals.length !== 1) throw new UsageError('Give one game id or URL.')

  const match = positionals[0].match(/^(?:https?:\/\/[^/]+\/games\/)?(\d+)\/?(?:[?#].*)?$/)
  const gameId = match ? Number(match[1]) : 0
  if (gameId < 1 || gameId > MAX_INT) throw new UsageError(`"${positionals[0]}" isn't a game id or URL.`)

  let players = null
  if (values.players !== undefined) {
    if (!/^\d+$/.test(values.players) || Number(values.players) > MAX_COUNT) {
      throw new UsageError(`--players must be a whole number from 0 to ${MAX_COUNT}.`)
    }
    players = Number(values.players)
  }
  return { gameId, players }
}

const fakeEmail = (n) => `fake-player-${n}@sportsmeet.test`
const isFake = (user) => /^fake-player-\d+@sportsmeet\.test$/.test(user.email)

// The first `count` fake players who aren't in `taken`, creating any that don't exist yet.
async function pickFakes(orm, count, taken, sport) {
  const picked = []
  for (let n = 1; picked.length < count; n++) {
    const email = fakeEmail(n)
    const name = NAMES[n - 1] ?? `Fake Player ${n}`
    const user = (await orm.User.where({ email }).first()) ?? (await orm.User.create({ email, name }))
    if (taken.has(user.id)) continue
    // Gives the player a skill label on the roster.
    if (!(await orm.UserSport.where({ userId: user.id, sport }).first())) {
      await orm.UserSport.create({ userId: user.id, sport, skill: SKILLS[n % SKILLS.length] })
    }
    picked.push(user)
  }
  return picked
}

async function fillGame(orm, { gameId, players }) {
  const current = await orm.Game.where({ id: gameId }).first()
  if (!current) throw new Error(`There is no game ${gameId}.`)
  // Rewriting the same value locks the row, so the app can't change the roster meanwhile.
  const game = await orm.Game.where({ id: gameId }).update({ status: current.status })
  if (game.status !== 'open') throw new Error('This game has been canceled.')
  if (new Date(game.time) <= new Date()) throw new Error('This game has already started. Pick an upcoming one.')

  const participants = await orm.GameParticipant.where({ gameId }).all()
  const waitlist = await orm.WaitlistEntry.where({ gameId }).all()
  const inGame = await orm.User.where((u) => u.id.in(participants.map((p) => p.userId))).all()
  const fakesInGame = inGame.filter(isFake).length

  // The host takes a spot without being a participant.
  const open = Math.max(0, game.maxPlayers - 1 - participants.length)
  const wanted = players === null ? open : Math.max(0, players - fakesInGame)
  const count = Math.min(wanted, open)
  if (count > MAX_FILL) {
    throw new Error(`This game has ${open} open spots. Lower its player limit, or choose a number with --players.`)
  }

  const taken = new Set([game.ownerId, ...participants.map((p) => p.userId), ...waitlist.map((w) => w.userId)])
  const added = await pickFakes(orm, count, taken, game.sport)

  // Distinct times: the database's default is the same for a whole transaction, which would leave
  // the order players joined in undefined.
  const now = Date.now()
  for (const [i, user] of added.entries()) {
    await orm.GameParticipant.create({ gameId, userId: user.id, joinedAt: new Date(now + i) })
  }

  return { game, added, total: participants.length + added.length + 1, fakesInGame, capped: wanted > open, players }
}

function report({ game, added, total, fakesInGame, capped, players }) {
  console.log(`Game ${game.id}: ${game.title ?? `${game.sport} at ${game.place}`}`)
  console.log(`Added ${added.length} fake players. The roster is ${total} of ${game.maxPlayers}, counting the host.`)
  for (const user of added) console.log(`  + ${user.name}`)
  if (capped) console.log(`Only that many spots were open, so there are fewer than ${players} fake players.`)
  if (players !== null && fakesInGame > players) {
    console.log(`It already had ${fakesInGame} fake players; none were removed.`)
  }
  console.log(`Open or reload http://localhost:5173/games/${game.id}`)
}

try {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to add fake players in production.')
  const options = readArgs()
  report(await client.transaction((tx) => fillGame(tx.orm.public, options)))
} catch (err) {
  console.error(err instanceof UsageError ? `${err.message}\n\n${USAGE}` : err.message)
  process.exitCode = 1
} finally {
  await client.close()
}
