// Brings an existing local database up to date with columns added to prisma/contract.prisma after
// it was created. `npx prisma db init` only sets up a new database, and `npx prisma db update`
// would also drop the login `session` table (signing everyone out), so new columns are added here
// instead. Each change uses IF NOT EXISTS, so running this on every server start is safe and does
// nothing once the database is current.
//
// When a column is added to the contract, add a line below so everyone's database picks it up.
import { client } from '../prisma/db.js'

export async function upgradeDatabase() {
  // From the onboarding work: whether the user finished (or skipped) "Set up profile".
  await client.execute(
    client.raw.sql`ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "onboardingCompleted" boolean NOT NULL DEFAULT false`
      .affectedCount()
      .build(),
  )
}
