// Adds any sample data that's missing, without deleting anything. The server does the same each time
// it starts, so this is only needed to load the data without starting it.
// Usage: npm run db:seed   (the database must already have the tables: npx prisma db init)
// `npm run db:demo-games` does the same; it's kept because older instructions use it.
import { loadSampleData, sampleDataEnabled } from './sample/load.js'

try {
  if (process.env.NODE_ENV === 'production' && !sampleDataEnabled()) {
    throw new Error('Sample data is off in production. Set SAMPLE_DATA=on to load it.')
  }
  const { games, removed } = await loadSampleData()
  if (removed) console.log(`Removed ${removed} old demo games.`)
  console.log(games ? `Added ${games} sample games.` : 'The sample data is already up to date.')
} catch (err) {
  const hint = err.code === '42P01' ? ' The tables are missing. Run: npx prisma db init' : ''
  console.error(`Sample data could not be loaded: ${err.message.replace(/\.$/, "")}.${hint}`)
  process.exitCode = 1
}
