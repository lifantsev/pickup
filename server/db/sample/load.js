// Adds the sample people, places and games. Runs on every server start (see index.js) and from
// `npm run db:seed`.
//
// It only adds what's missing: games for the next two weeks, plus four weeks of past games the first
// time. The "sample_data" table remembers every game already added, so running it again never makes
// a duplicate, and a sample game someone edited or deleted stays that way. Nothing a real user made is
// changed, except that the first run also removes the old demo data (see cleanup.js).
//
// SAMPLE_DATA=off turns it off. It is off in production unless SAMPLE_DATA=on.
import pg from 'pg'
import { hashPassword } from '../../services/passwords.js'
import { removeOldDemoData } from './cleanup.js'
import { GAMES } from './games.js'
import { PEOPLE } from './people.js'
import { VENUES } from './venues.js'

// Documented in README.md. Never set in production.
const DEMO_PASSWORD = 'pickup-demo'

const DAYS_AHEAD = 14
const DAYS_BACK = 28
const HOUR = 3_600_000
const DAY = 24 * HOUR

const inProduction = process.env.NODE_ENV === 'production'
export const sampleDataEnabled = () => {
  const setting = process.env.SAMPLE_DATA?.trim().toLowerCase()
  if (setting === 'off') return false
  return setting === 'on' || !inProduction
}

// Repeatable "randomness": the same text always gives the same number from 0 up to 1.
const chance = (text) => {
  let hash = 2166136261
  for (const ch of text) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909)
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296
}
const shuffled = (list, seed, nameOf) =>
  [...list].sort((a, b) => chance(seed + nameOf(a)) - chance(seed + nameOf(b)))

// The time in Los Angeles for a date, whatever timezone the server is in.
const laParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
})
const asLa = (date) => {
  const p = Object.fromEntries(laParts.formatToParts(date).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
}
// `wall` is an LA date and time written as if it were UTC. Two passes settle daylight saving changes.
const fromLa = (wall) => {
  let time = wall
  for (let i = 0; i < 2; i++) time += wall - asLa(new Date(time))
  return new Date(time)
}

// Every scheduled game from `back` days ago to `ahead` days from now.
function occurrences(now, back, ahead) {
  const today = Math.floor(asLa(now) / DAY)
  const list = []
  for (let day = today - back; day < today + ahead; day++) {
    const weekday = (day + 4) % 7 // day 0, Jan 1 1970, was a Thursday
    const week = Math.floor((day + 3) / 7) % 2 ? 'b' : 'a'
    for (const game of GAMES) {
      if (game.day !== weekday || (game.week && game.week !== week)) continue
      const [hour, minute] = game.time.split(':').map(Number)
      const time = fromLa(day * DAY + (hour * 60 + minute) * 60_000)
      list.push({ ...game, time, key: `${game.id}:${new Date(day * DAY).toISOString().slice(0, 10)}`, daysAway: day - today })
    }
  }
  return list
}

async function ensurePeople(sql, now) {
  const ids = new Map()
  for (const person of PEOPLE) {
    const found = await sql.query('SELECT id FROM "User" WHERE email = $1', [person.email])
    if (found.rows[0]) {
      ids.set(person.name, found.rows[0].id)
      continue
    }
    const password = person.login && !inProduction ? await hashPassword(DEMO_PASSWORD) : null
    const joined = new Date(now - (60 + chance(person.name) * 300) * DAY)
    const { rows: [user] } = await sql.query(
      `INSERT INTO "User" (email, name, bio, "homeLabel", "homeLat", "homeLng", "onboardingCompleted", "passwordHash", "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, true, $7, $8) RETURNING id`,
      [person.email, person.name, person.bio, person.homeLabel ?? null, person.homeLat ?? null, person.homeLng ?? null, password, joined],
    )
    for (const { sport, skill } of person.sports) {
      await sql.query('INSERT INTO "UserSport" ("userId", sport, skill) VALUES ($1, $2, $3)', [user.id, sport, skill])
    }
    ids.set(person.name, user.id)
  }
  return ids
}

async function ensureVenues(sql) {
  const ids = {}
  for (const [key, venue] of Object.entries(VENUES)) {
    const found = await sql.query('SELECT id FROM "Location" WHERE name = $1 ORDER BY id LIMIT 1', [venue.name])
    ids[key] = found.rows[0]?.id ?? (await sql.query(
      'INSERT INTO "Location" (name, address, lat, lng) VALUES ($1, $2, $3, $4) RETURNING id',
      [venue.name, venue.address, venue.lat, venue.lng],
    )).rows[0].id
  }
  return ids
}

// When each sample person is already playing, so nobody is in two games at once.
async function loadBusy(sql, userIds) {
  const { rows } = await sql.query(
    `SELECT g.time, g."durationMin", u.id FROM "Game" g JOIN "User" u ON u.id = g."ownerId"
       OR EXISTS (SELECT 1 FROM "GameParticipant" p WHERE p."gameId" = g.id AND p."userId" = u.id)
       OR EXISTS (SELECT 1 FROM "WaitlistEntry" w WHERE w."gameId" = g.id AND w."userId" = u.id)
     WHERE u.id = ANY($1)`,
    [[...userIds]],
  )
  return rows.map((row) => ({ id: row.id, start: row.time.getTime(), end: row.time.getTime() + row.durationMin * 60_000 }))
}

// Who plays: people who are always in this game first, then people who play the sport, closest to the
// game's level first.
function pickPlayers(game, isFree) {
  const people = PEOPLE.filter((p) => p.name !== game.host && isFree(p) && p.sports.some((s) => s.sport === game.sport))
  const fits = (p) => {
    const skill = p.sports.find((s) => s.sport === game.sport).skill
    return game.skill === 'All levels' || skill === game.skill ? 0 : skill === 'Intermediate' || game.skill === 'Intermediate' ? 1 : 2
  }
  const order = shuffled(people, game.key, (p) => p.name).sort((a, b) => fits(a) - fits(b))
  const named = (names) => order.filter((p) => names.includes(p.name))
  const waiting = named(game.includeWaiting)
  const queue = [...new Set([...named(game.include), ...order])].filter((p) => !waiting.includes(p))

  // Games further away have fewer people in them so far.
  const wanted = game.daysAway > 7 ? Math.max(1, Math.round(game.players * 0.6)) : game.players
  const players = queue.slice(0, wanted - 1)
  const isFull = players.length + 1 >= game.maxPlayers
  const waitlist = isFull ? [...waiting, ...queue.slice(players.length)].slice(0, game.waitlist) : []
  return { players, waitlist }
}

async function addGame(sql, game, ids, venueId, now, busy) {
  const start = game.time.getTime()
  const end = start + game.durationMin * 60_000
  const isFree = (person) => !busy.some((b) => b.id === ids.get(person.name) && b.start < end && start < b.end)
  const { players, waitlist } = pickPlayers(game, isFree)
  const hostId = ids.get(game.host)

  // Posted a few days before the game, with joins and comments spread out between then and now.
  const until = Math.min(now, start - HOUR)
  const posted = Math.min(start - (4 + chance(game.key) * 5) * DAY, now - (8 + chance(game.key) * 60) * HOUR)
  const at = (fraction) => new Date(posted + (until - posted) * fraction)
  const spread = (i, total) => at(0.05 + (0.85 * (i + chance(`${game.key}${i}`) * 0.7)) / total)

  const venue = VENUES[game.venue]
  const { rows: [{ id }] } = await sql.query(
    `INSERT INTO "Game" (sport, place, time, "ownerId", title, skill, "durationMin", "maxPlayers", notes, status, "locationId", "createdAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [game.sport, venue.name, game.time, hostId, game.title, game.skill, game.durationMin, game.maxPlayers, game.notes,
      game.canceled ? 'canceled' : 'open', venueId, new Date(posted)],
  )
  const joins = [...players, ...waitlist]
  for (const [i, person] of joins.entries()) {
    const when = spread(i, joins.length)
    await (i < players.length
      ? sql.query('INSERT INTO "GameParticipant" ("userId", "gameId", "joinedAt") VALUES ($1, $2, $3)', [ids.get(person.name), id, when])
      : sql.query('INSERT INTO "WaitlistEntry" ("userId", "gameId", "createdAt") VALUES ($1, $2, $3)', [ids.get(person.name), id, when]))
  }
  for (const person of [game.host, ...joins.map((p) => p.name)]) busy.push({ id: ids.get(person), start, end })

  // Only this week's games have conversations, so the same one isn't repeated every week. A comment
  // from a player number that isn't in this game (yet) is left out, along with its replies.
  const hasTalk = game.daysAway >= 0 && game.daysAway <= 7
  let parentId = null
  for (const [i, [who, body, kind]] of game.comments.entries()) {
    const isReply = kind === 'reply'
    const authorId = who === 'host' ? hostId : ids.get(joins[who - 1]?.name)
    if (!authorId || (isReply && !parentId) || (!hasTalk && !isReply && kind !== 'pin')) {
      if (!isReply) parentId = null
      continue
    }
    const { rows: [comment] } = await sql.query(
      'INSERT INTO "Comment" ("gameId", "authorId", body, pinned, "parentId", "createdAt") VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
      [id, authorId, body, kind === 'pin', isReply ? parentId : null, at(0.92 + (0.07 * i) / game.comments.length)],
    )
    if (!isReply) parentId = comment.id
  }
}

// Returns how many games were added and how many old demo games were removed.
export async function loadSampleData({ now = new Date() } = {}) {
  const sql = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await sql.connect()
  try {
    // One transaction, one at a time: two servers starting together can't both add the same game.
    await sql.query('BEGIN')
    await sql.query(`SELECT pg_advisory_xact_lock(hashtext('sportsmeet sample data'))`)
    await sql.query(`CREATE TABLE IF NOT EXISTS sample_data (key text PRIMARY KEY, "addedAt" timestamptz NOT NULL DEFAULT now())`)

    const removed = await removeOldDemoData(sql)

    // The database was emptied since the last run, so start over.
    const { rows: [{ count }] } = await sql.query('SELECT count(*)::int FROM "User" WHERE email = ANY($1)', [PEOPLE.map((p) => p.email)])
    if (count === 0) await sql.query(`DELETE FROM sample_data WHERE key LIKE 'game:%'`)

    const { rows: added } = await sql.query(`SELECT key FROM sample_data WHERE key LIKE 'game:%'`)
    const known = new Set(added.map((row) => row.key))
    const games = occurrences(now, known.size === 0 ? DAYS_BACK : 0, DAYS_AHEAD)
      .filter((game) => !known.has(`game:${game.key}`))
      // Past games are only added with the first load.
      .filter((game) => known.size === 0 || game.time > now)
      // A canceled one is only worth showing while it's coming up.
      .filter((game) => !game.canceled || game.time > now)

    const ids = await ensurePeople(sql, now.getTime())
    const venueIds = await ensureVenues(sql)
    const busy = await loadBusy(sql, ids.values())
    // Every host counts as busy for their own games before anyone is picked.
    for (const game of games) {
      const start = game.time.getTime()
      busy.push({ id: ids.get(game.host), start, end: start + game.durationMin * 60_000 })
    }
    for (const game of games) {
      await addGame(sql, game, ids, venueIds[game.venue], now.getTime(), busy)
      await sql.query('INSERT INTO sample_data (key) VALUES ($1)', [`game:${game.key}`])
    }
    await sql.query('COMMIT')
    return { games: games.length, removed }
  } catch (err) {
    await sql.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    await sql.end()
  }
}

// For the server: a problem with sample data is logged and never stops the app.
export async function refreshSampleData() {
  if (!sampleDataEnabled()) return
  try {
    const { games, removed } = await loadSampleData()
    if (removed) console.log(`Removed ${removed} old demo games.`)
    if (games) console.log(`Added ${games} sample games.`)
  } catch (err) {
    console.warn(`Sample data could not be loaded: ${err.message}`)
  }
}
