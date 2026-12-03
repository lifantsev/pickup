// Hands the account you registered an upcoming game to host, with a full roster and a waitlist
// behind it, so the host tools can be tried straight away.
// Usage: npm run db:demo-host -- you@example.com
//
// Deletes nothing. It moves one upcoming game to you and adds sample users to its roster and
// waitlist; run it again with another email to hand the same game to someone else.
import { client } from '../prisma/db.js'

const email = process.argv[2]
if (!email) {
  console.error('Usage: npm run db:demo-host -- you@example.com')
  process.exit(1)
}

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to rewrite game ownership in production.')
  process.exit(1)
}

// Two spare seats behind a full roster is enough to watch a promotion happen.
const WAITLIST_SIZE = 2

try {
  const summary = await client.transaction(async (tx) => {
    const orm = tx.orm.public

    const user = await orm.User.where({ email }).first()
    if (!user) throw new Error(`No account with the email ${email}. Register in the app first.`)

    // The soonest game that has not started yet, so it shows up at the top of Discover.
    const upcoming = (await orm.Game.where({}).all())
      .filter((game) => game.status === 'open' && new Date(game.time) > new Date())
      .sort((a, b) => new Date(a.time) - new Date(b.time))
    const game = upcoming.find((candidate) => candidate.ownerId !== user.id) ?? upcoming[0]
    if (!game) throw new Error('No upcoming games. Run `npm run db:seed` first.')

    await orm.Game.where({ id: game.id }).update({ ownerId: user.id })

    // The host owns the game and is never a GameParticipant, so a full roster is maxPlayers - 1.
    const participants = await orm.GameParticipant.where({ gameId: game.id }).all()
    const waitlist = await orm.WaitlistEntry.where({ gameId: game.id }).all()
    const spoken = new Set([user.id, ...participants.map((p) => p.userId), ...waitlist.map((w) => w.userId)])

    const others = (await orm.User.where({}).all()).filter((candidate) => !spoken.has(candidate.id))
    let next = 0
    const counts = { joined: 0, waitlisted: 0 }

    while (participants.length + counts.joined + 1 < game.maxPlayers && next < others.length) {
      await orm.GameParticipant.create({ gameId: game.id, userId: others[next++].id })
      counts.joined++
    }
    while (counts.waitlisted < WAITLIST_SIZE && next < others.length) {
      await orm.WaitlistEntry.create({ gameId: game.id, userId: others[next++].id })
      counts.waitlisted++
    }

    return { game, counts, waiting: waitlist.length + counts.waitlisted }
  })

  const { game, counts, waiting } = summary
  console.log(`${email} now hosts game ${game.id}: ${game.title ?? game.sport} at ${new Date(game.time).toLocaleString()}`)
  console.log(`Added ${counts.joined} players to the roster and ${counts.waitlisted} to the waitlist (${waiting} waiting).`)
  console.log(`Open http://localhost:5173/games/${game.id} to use the host tools.`)
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
} finally {
  await client.close()
}
