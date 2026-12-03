// Adds fake players to a game you created, so editing it and its details page can be tried with a
// roster. The fake players have no password, so nobody can sign in as them.
// Usage: npm run db:fill-game -- <game id or URL> [--players N] [--waitlist N]
//        npm run db:fill-game -- <game id or URL> --clear
//
// Fills every open spot, or with --players tops the game up to N fake players. A full game also gets
// fake players on its waitlist. Removes nobody, and is safe to run again: fake players already in the
// game or waiting count toward N. The first run with a fake player in the game also adds two comments
// and a reply.
//
// --clear takes the fake players, their comments and their messages out of this one game. Replies to
// their comments go too, even a real user's. The fake accounts stay, ready for the next game.
import { parseArgs } from 'node:util'
import { client } from '../prisma/db.js'

const USAGE = `Usage: npm run db:fill-game -- <game id or URL> [--players N] [--waitlist N]
       npm run db:fill-game -- <game id or URL> --clear

  npm run db:fill-game -- 57                                fill every open spot, 3 waiting
  npm run db:fill-game -- http://localhost:5173/games/57    the same, with the page's URL
  npm run db:fill-game -- 57 --players 4                    have 4 fake players in the game
  npm run db:fill-game -- 57 --waitlist 5                   fill it, with 5 fake players waiting
  npm run db:fill-game -- 57 --clear                        take the fake players out again`

// The largest --players or --waitlist, matching the edit form's player limit.
const MAX_COUNT = 30
// Creating a game allows a huge player limit, so don't fill one without asking.
const MAX_FILL = 60
const DEFAULT_WAITLIST = 3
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
    parsed = parseArgs({
      allowPositionals: true,
      options: { players: { type: 'string' }, waitlist: { type: 'string' }, clear: { type: 'boolean' } },
    })
  } catch (err) {
    throw new UsageError(err.message)
  }
  const { positionals, values } = parsed
  if (positionals.length !== 1) throw new UsageError('Give one game id or URL.')

  const match = positionals[0].match(/^(?:https?:\/\/[^/]+\/games\/)?(\d+)\/?(?:[?#].*)?$/)
  const gameId = match ? Number(match[1]) : 0
  if (gameId < 1 || gameId > MAX_INT) throw new UsageError(`"${positionals[0]}" isn't a game id or URL.`)

  // null when the option wasn't given.
  const countOf = (name) => {
    if (values[name] === undefined) return null
    if (!/^\d+$/.test(values[name]) || Number(values[name]) > MAX_COUNT) {
      throw new UsageError(`--${name} must be a whole number from 0 to ${MAX_COUNT}.`)
    }
    return Number(values[name])
  }
  const options = { gameId, players: countOf('players'), waitlist: countOf('waitlist'), clear: values.clear ?? false }
  if (options.clear && (options.players !== null || options.waitlist !== null)) {
    throw new UsageError("--clear can't be combined with --players or --waitlist.")
  }
  return options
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

// Adds two comments and a reply from players in the game, unless a fake player has already commented.
// Returns how many were added.
async function addComments(orm, gameId, roster, now) {
  if (roster.length === 0) return 0
  const existing = await orm.Comment.where({ gameId }).include('author').all()
  if (existing.some((comment) => isFake(comment.author))) return 0

  // A single player writes everything.
  const [first, second = first] = roster
  // Distinct times, so the order of the thread is certain.
  const question = await orm.Comment.create({
    gameId,
    authorId: first.id,
    body: 'Looking forward to this! Should I bring any gear?',
    createdAt: new Date(now),
  })
  await orm.Comment.create({
    gameId,
    authorId: second.id,
    parentId: question.id,
    body: 'I have some extra if anyone needs it.',
    createdAt: new Date(now + 1),
  })
  await orm.Comment.create({
    gameId,
    authorId: second.id,
    body: 'I might be about five minutes late.',
    createdAt: new Date(now + 2),
  })
  return 3
}

async function lockGame(orm, gameId) {
  const current = await orm.Game.where({ id: gameId }).first()
  if (!current) throw new Error(`There is no game ${gameId}.`)
  // Rewriting the same value locks the row, so the app can't change the roster meanwhile.
  return orm.Game.where({ id: gameId }).update({ status: current.status })
}

async function clearGame(orm, { gameId }) {
  const game = await lockGame(orm, gameId)
  const ids = (await orm.User.where({}).all()).filter(isFake).map((user) => user.id)

  const players = await orm.GameParticipant.where({ gameId }).where((p) => p.userId.in(ids)).deleteAndCount()
  const waiting = await orm.WaitlistEntry.where({ gameId }).where((w) => w.userId.in(ids)).deleteAndCount()
  // Counted before and after, because deleting a comment also deletes its replies.
  const before = (await orm.Comment.where({ gameId }).all()).length
  await orm.Comment.where({ gameId }).where((c) => c.authorId.in(ids)).deleteAndCount()
  const comments = before - (await orm.Comment.where({ gameId }).all()).length
  await orm.PlayerMessage.where({ gameId }).where((m) => m.toUserId.in(ids)).deleteAndCount()
  await orm.PlayerMessage.where({ gameId }).where((m) => m.fromUserId.in(ids)).deleteAndCount()

  const stillWaiting = (await orm.WaitlistEntry.where({ gameId }).all()).length
  return { game, players, waiting, comments, stillWaiting }
}

function reportClear({ game, players, waiting, comments, stillWaiting }) {
  console.log(`Game ${game.id}: ${titleOf(game)}`)
  console.log(`Removed ${players} fake players from the roster and ${waiting} from the waitlist.`)
  console.log(`Removed ${comments} comments, counting replies to them.`)
  if (stillWaiting > 0) console.log(`${stillWaiting} real users are still waiting. Saving any edit to the game moves them into open spots.`)
  console.log(`Open or reload ${pageUrl(game)}`)
}

const titleOf = (game) => game.title ?? `${game.sport} at ${game.place}`
const pageUrl = (game) => `http://localhost:5173/games/${game.id}`

async function fillGame(orm, { gameId, players, waitlist: waitlistOption }) {
  const game = await lockGame(orm, gameId)
  if (game.status !== 'open') throw new Error('This game has been canceled.')
  if (new Date(game.time) <= new Date()) throw new Error('This game has already started. Pick an upcoming one.')

  const participants = await orm.GameParticipant.where({ gameId }).all()
  const waitlist = await orm.WaitlistEntry.where({ gameId }).all()
  const inGame = await orm.User.where((u) => u.id.in(participants.map((p) => p.userId))).all()
  const waitingUsers = await orm.User.where((u) => u.id.in(waitlist.map((w) => w.userId))).all()
  const fakesInGame = inGame.filter(isFake).length
  const fakesWaiting = waitingUsers.filter(isFake).length

  // The host takes a spot without being a participant.
  const open = Math.max(0, game.maxPlayers - 1 - participants.length)
  const wanted = players === null ? open : Math.max(0, players - fakesInGame)
  const count = Math.min(wanted, open)
  if (count > MAX_FILL) {
    throw new Error(`This game has ${open} open spots. Lower its player limit, or choose a number with --players.`)
  }

  // The app only lets people wait for a full game.
  const isFull = count === open
  if (!isFull && waitlistOption > 0) {
    throw new Error('Only a full game can have a waitlist. Leave out --players to fill it.')
  }
  const waitlistTarget = isFull ? (waitlistOption ?? DEFAULT_WAITLIST) : 0

  const taken = new Set([game.ownerId, ...participants.map((p) => p.userId), ...waitlist.map((w) => w.userId)])
  const added = await pickFakes(orm, count, taken, game.sport)
  for (const user of added) taken.add(user.id)
  const queued = await pickFakes(orm, Math.max(0, waitlistTarget - fakesWaiting), taken, game.sport)

  // Distinct times: the database's default is the same for a whole transaction, which would leave
  // the order players joined or queued in undefined.
  const now = Date.now()
  for (const [i, user] of added.entries()) {
    await orm.GameParticipant.create({ gameId, userId: user.id, joinedAt: new Date(now + i) })
  }

  for (const [i, user] of queued.entries()) {
    await orm.WaitlistEntry.create({ gameId, userId: user.id, createdAt: new Date(now + i) })
  }

  const roster = [...inGame.filter(isFake), ...added]
  const comments = await addComments(orm, gameId, roster, now)

  return {
    game,
    comments,
    added,
    queued,
    total: participants.length + added.length + 1,
    waiting: waitlist.length + queued.length,
    fakesInGame,
    fakesWaiting,
    capped: wanted > open,
    players,
    waitlistOption,
  }
}

function report({ game, comments, added, queued, total, waiting, fakesInGame, fakesWaiting, capped, players, waitlistOption }) {
  console.log(`Game ${game.id}: ${titleOf(game)}`)
  console.log(`Added ${added.length} fake players to the roster. It is ${total} of ${game.maxPlayers}, counting the host.`)
  for (const user of added) console.log(`  + ${user.name}`)
  if (capped) console.log(`Only that many spots were open, so there are fewer than ${players} fake players.`)
  if (players !== null && fakesInGame > players) {
    console.log(`It already had ${fakesInGame} fake players; none were removed.`)
  }
  console.log(`Added ${queued.length} fake players to the waitlist (${waiting} waiting).`)
  for (const user of queued) console.log(`  + ${user.name}`)
  if (waitlistOption !== null && fakesWaiting > waitlistOption) {
    console.log(`It already had ${fakesWaiting} fake players waiting; none were removed.`)
  }
  if (comments > 0) console.log(`Added ${comments} comments, one of them a reply.`)
  console.log(`Open or reload ${pageUrl(game)}`)
}

try {
  if (process.env.NODE_ENV === 'production') throw new Error('Refusing to change fake players in production.')
  const options = readArgs()
  if (options.clear) reportClear(await client.transaction((tx) => clearGame(tx.orm.public, options)))
  else report(await client.transaction((tx) => fillGame(tx.orm.public, options)))
} catch (err) {
  console.error(err instanceof UsageError ? `${err.message}\n\n${USAGE}` : err.message)
  process.exitCode = 1
} finally {
  await client.close()
}
