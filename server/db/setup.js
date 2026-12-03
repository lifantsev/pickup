// Used by scripts/dev.sh: creates the database if it doesn't exist yet. Exits 0 when the tables are
// there, 10 when they still have to be created, and 1 on an error. Never changes an existing database.
import pg from 'pg'

const url = new URL(process.env.DATABASE_URL)
const name = decodeURIComponent(url.pathname.slice(1))
const connect = async (connectionString) => {
  const sql = new pg.Client({ connectionString })
  await sql.connect()
  return sql
}

try {
  let sql
  try {
    sql = await connect(url.href)
  } catch (err) {
    const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (err.code !== '3D000' || !isLocal) throw err // 3D000: no such database
    const admin = new URL(url)
    admin.pathname = '/postgres'
    const adminSql = await connect(admin.href)
    await adminSql.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}`)
    await adminSql.end()
    console.log(`Created the database "${name}".`)
    sql = await connect(url.href)
  }
  const { rows } = await sql.query(`SELECT to_regclass('public."User"') IS NOT NULL AS ready`)
  await sql.end()
  process.exitCode = rows[0].ready ? 0 : 10
} catch (err) {
  console.error(`Could not set up the database: ${err.message || err.code}`)
  console.error('Check DATABASE_URL in server/.env and the PostgreSQL steps in README.md.')
  process.exitCode = 1
}
