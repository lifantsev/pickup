// Removes the demo data earlier versions of the app loaded, once per database: the old demo accounts
// and every game they host. Real accounts and their games stay. Old places that were misnamed or had
// no address are replaced by the real ones in venues.js, and games held there move along.
import { VENUES } from './venues.js'

const OLD_ACCOUNTS = [
  'demo-host-navigation', 'demo-player-navigation', 'sample-organizer', 'sophia',
  'u_jordan', 'u_aisha', 'u_marcus', 'u_diego', 'u_priya', 'u_hannah', 'u_sam', 'u_ellie',
  'u_kevin', 'u_ben', 'u_ray', 'u_tyler',
].map((name) => `${name}@sportsmeet.test`)

const OLD_PLACES = {
  'pauley pavilion courts': VENUES.wooden,
  'rec center court 1': VENUES.wooden,
  'rec center court 2': VENUES.wooden,
  'drake stadium fields': VENUES.im,
  'im field': VENUES.im,
  'north turf field': VENUES.im,
  'sunset rec': VENUES.sunset,
  'south campus sand courts': VENUES.sunset,
  'westwood park': VENUES.westwood,
  'santa monica beach courts': VENUES.oceanpark,
}

const DONE = 'cleanup:old-demo-data'

// `sql` is a pg client inside a transaction. Returns how many games were removed.
export async function removeOldDemoData(sql) {
  const marked = await sql.query('INSERT INTO sample_data (key) VALUES ($1) ON CONFLICT DO NOTHING', [DONE])
  if (marked.rowCount === 0) return 0

  const games = await sql.query(
    'DELETE FROM "Game" WHERE "ownerId" IN (SELECT id FROM "User" WHERE email = ANY($1))',
    [OLD_ACCOUNTS],
  )
  await sql.query('DELETE FROM "User" WHERE email = ANY($1)', [OLD_ACCOUNTS])
  // A demo game handed to someone with db:demo-host is theirs now, so it only loses the label.
  await sql.query(`UPDATE "Game" SET title = regexp_replace(title, '^\\[Demo\\] ', '') WHERE title LIKE '[Demo] %'`)

  const { rows: places } = await sql.query('SELECT id, name FROM "Location" WHERE lower(name) = ANY($1)', [Object.keys(OLD_PLACES)])
  for (const place of places) {
    const venue = OLD_PLACES[place.name.toLowerCase()]
    const existing = await sql.query('SELECT id FROM "Location" WHERE name = $1 AND id <> $2 LIMIT 1', [venue.name, place.id])
    let id = place.id
    if (existing.rows[0]) id = existing.rows[0].id
    else await sql.query('UPDATE "Location" SET name = $2, address = $3, lat = $4, lng = $5 WHERE id = $1', [id, venue.name, venue.address, venue.lat, venue.lng])
    await sql.query('UPDATE "Game" SET "locationId" = $2, place = $3 WHERE "locationId" = $1', [place.id, id, venue.name])
    if (id !== place.id) await sql.query('DELETE FROM "Location" WHERE id = $1', [place.id])
  }
  return games.rowCount
}
