# pickup

UCLA CS 35L project: a web app for finding, hosting and joining pickup games around UCLA.

- [project requirements](https://web.cs.ucla.edu/classes/fall26/cs35L-2/project.html)
- [project planning doc](https://docs.google.com/document/d/1MEPbdbPozhvAt8uS3-quNM6sx3XvqxS496-_1Lgf4-0/)
- [design handoff](design/HANDOFF.md): screens, design tokens, data model and API
- [server and API reference](server/README.md): every endpoint, and the database commands

**In a hurry?** Jump to [Setup](#setup), then [Running the app](#running-the-app), then
[Signing in](#signing-in). Setup takes about five minutes.

## What it does

Browse pickup games near campus, join one, and run the ones you host.

- **Discover** — every upcoming game, searchable by title, location, sport or skill, and filtered
  by day and sport. Games are grouped by the hour they start, soonest first, and within an hour the
  one nearest you comes first.
- **Game details** — the roster, a map of the location, and a comment thread with replies the host
  can pin.
- **Join and waitlist** — join a game, or get in line when it's full. When a spot opens the person
  who has waited longest is moved onto the roster automatically.
- **Hosting** — the host edits the game's title, description, sport, skill, time, place and player
  limit in place on the page, and can remove players. Lowering the player limit moves the players
  who lose their spot to the front of the waitlist.
- **Profiles and sign-in** — a profile per user, with Google sign-in or email and password.

## Requirements

- **Node.js 22 or newer** — `node --version`
- **PostgreSQL 16 or newer** — `postgres --version`

## Setup

### 1. Install PostgreSQL

You need the PostgreSQL command-line tools (`initdb`, `pg_ctl`, `createdb`, `psql`) on your `PATH`.

| System | Command |
| --- | --- |
| macOS (Homebrew) | `brew install postgresql@16` |
| macOS (app) | install [Postgres.app](https://postgresapp.com/) |
| Debian / Ubuntu | `sudo apt install postgresql-16` |
| Fedora | `sudo dnf install postgresql-server` |
| Arch | `sudo pacman -S postgresql` |
| Nix | `nix develop` — the flake provides Node and PostgreSQL (ARM Linux only as written; change `system` in `flake.nix` for x86_64) |
| Windows | install [WSL2](https://learn.microsoft.com/windows/wsl/install), then follow the Debian/Ubuntu row inside it |

On **Debian and Ubuntu** these tools are not on your `PATH` by default. Add them:

```bash
export PATH="/usr/lib/postgresql/16/bin:$PATH"
```

On **macOS with Homebrew** you may need the same:

```bash
export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
```

Put that line in your `~/.bashrc` or `~/.zshrc` so it applies to new terminals.

**Windows note:** the rest of this guide uses shell commands and `scripts/dev.sh` is a bash script,
so run everything inside WSL2 and clone the repository into the WSL filesystem (your home
directory, not `/mnt/c`). Native Windows works too, but you have to skip `scripts/dev.sh` and start
the two servers in separate terminals, as described under [Running the app](#running-the-app).

### 2. Install dependencies

From the repository root:

```bash
npm --prefix server install && npm --prefix client install
```

This creates `server/node_modules` and `client/node_modules`, which are not committed.

### 3. Create the configuration files

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Then open `server/.env` and set two values:

- **`GOOGLE_CLIENT_ID`** — the server refuses to start without it. If you are not setting up Google
  sign-in, any non-empty value works, because you can sign in with email and password instead:

  ```
  GOOGLE_CLIENT_ID=unused
  ```

- **`SESSION_SECRET`** — replace `your_session_secret_here` with any long random string. It signs
  the login cookie.

Leave `DATABASE_URL` as it is; it matches the database created in the next step.

`client/.env` only matters for Google sign-in and the map. The app runs without changing it — see
[Google sign-in and the map](#google-sign-in-and-the-map).

### 4. Start PostgreSQL and create the database

This creates a PostgreSQL instance inside the project folder, so it cannot disturb any other
database on your machine, and it needs no `sudo`.

```bash
initdb -D server/.postgres
pg_ctl -D server/.postgres -l server/.postgres/logfile start
createdb -h localhost sportsmeet
```

You only run `initdb` and `createdb` once. From then on `scripts/dev.sh` starts and stops the
database for you.

> Already running PostgreSQL as a system service? Then run only `createdb -h localhost sportsmeet`
> and skip `scripts/dev.sh`, which expects the project-local instance. Start the two servers in
> separate terminals instead.

### 5. Create the tables and load the sample data

```bash
cd server
npx prisma db init
npm run db:seed
npm run db:demo-games
cd ..
```

- `npx prisma db init` creates the tables from `server/prisma/contract.prisma`.
- `npm run db:seed` empties the database and loads `design/sample-data.json`: 13 users, 5 locations,
  50 games and their comments.
- `npm run db:demo-games` **is not optional for a first run.** The sample games have fixed dates
  that are now in the past, and Discover only lists upcoming games, so without this step the app
  looks empty. This adds about 30 games spread over the next seven days.

## Running the app

From the repository root:

```bash
bash scripts/dev.sh
```

This starts PostgreSQL (if it is not already running), the API on
**http://localhost:3001** and the web app on **http://localhost:5173**. Open
http://localhost:5173 and press **Ctrl+C** to stop everything. The script leaves a PostgreSQL
instance running if it did not start it, and never touches your data.

To run the pieces separately, use two terminals, each from the repository root:

```bash
cd server && npm run dev
```

```bash
cd client && npm run dev
```

The web app forwards every `/api/...` request to the API, so the client calls
`fetch('/api/games')` directly and there is no CORS setup to do.

## Signing in

The app requires you to sign in. **Use email and password** — it needs no external accounts or
keys:

1. Open http://localhost:5173, which shows the sign-in page until you are signed in.
2. Click **New here? Create an account**.
3. Enter any name, any email address and a password of at least 8 characters.

That account is created in your local database and signs you in immediately. Sign back in later
with the same email and password.

The sample users loaded by `npm run db:seed` have no passwords, so you cannot sign in as them. They
appear as the hosts and players of the sample games.

### Seeing the host's tools

**Create game** in the menu bar is still a placeholder, so the way to become a host is to take over
one of the sample games. After registering, run this once, with the email you registered:

```bash
psql -h localhost sportsmeet -c "UPDATE \"Game\" SET \"ownerId\" = (SELECT id FROM \"User\" WHERE email = 'you@example.com') WHERE id = 1"
```

Reload game 1 (http://localhost:5173/games/1) and you are its host: **Edit game** appears, and each
player on the roster and the waitlist gets a **Remove** button.

## What is not built yet

So the demo holds no surprises: **Map** and **Create game** in the menu bar are disabled
placeholders. Games are created through `POST /api/games` or the sample data, not through the UI.

## Google sign-in and the map

Both are optional. Everything else works without them.

| Variable | File | What it enables |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | `server/.env` | verifies Google sign-ins (any value if unused) |
| `VITE_GOOGLE_CLIENT_ID` | `client/.env` | the "Sign in with Google" button |
| `VITE_GOOGLE_MAPS_API_KEY` | `client/.env` | the map on a game's page |
| `VITE_GOOGLE_MAP_ID` | `client/.env` | an optional map style |

Get a Google OAuth client ID from the [Google Cloud console](https://console.cloud.google.com/apis/credentials)
with `http://localhost:5173` as an authorized JavaScript origin, and put the same value in
`GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`. Get a Maps key from the same console with the
**Maps JavaScript API** enabled.

Without a Maps key the game page simply leaves the map out; the location's name, address and the
"Get directions" link still work. Vite reads `client/.env` at startup, so restart the client after
editing it.

## Troubleshooting

**`Missing script: "db:reset"`** — that script does not exist. Use `npm run db:seed`.

**`GOOGLE_CLIENT_ID is not set in .env`** — set it in `server/.env` to any non-empty value, as in
[step 3](#3-create-the-configuration-files).

**`relation "User" does not exist`** — the tables were never created. Run `npx prisma db init` in
`server/`.

**Discover shows no games** — the sample games are in the past. Run `npm run db:demo-games` in
`server/`.

**`pg_ctl: command not found`, or `scripts/dev.sh` says PostgreSQL is missing from PATH** — add the
PostgreSQL tools to your `PATH` as shown in [step 1](#1-install-postgresql).

**`PostgreSQL data directory is missing`** — run the `initdb` command from
[step 4](#4-start-postgresql-and-create-the-database).

**PostgreSQL will not start, or port 5432 is in use** — another PostgreSQL is already running on
that port. Either use it (run only `createdb -h localhost sportsmeet` and start the servers in two
terminals) or stop it first. `server/.postgres/logfile` holds the startup errors.

**`prisma db update` refuses to run because of the `session` table** — that table is created by the
login session store, not by the contract, so Prisma offers to drop it. Apply your change with
`ALTER TABLE` by hand instead.

## Project layout

```
client/    React app (Vite), http://localhost:5173
server/    Express API + PostgreSQL, http://localhost:3001
  prisma/  the data model (contract.prisma) and the database client
  routes/  the API endpoints
  db/      seed.js and addDemoGames.js
scripts/   dev.sh, which runs everything together
design/    the UI spec and design/sample-data.json
```

## Database commands

Run these from `server/`.

| Command | What it does |
| --- | --- |
| `npx prisma db init` | create the tables from the contract (first run only) |
| `npm run db:seed` | empty the database and reload the sample data |
| `npm run db:demo-games` | add games over the next seven days; deletes nothing, safe to repeat |
| `npx prisma db update` | apply a change you made to `prisma/contract.prisma` |
| `psql -h localhost sportsmeet` | open a SQL prompt against the database |

Re-run `npm run db:seed` whenever the data model changes, or whenever you want a clean database.
It deletes everything, including any account you registered.
