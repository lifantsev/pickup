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
- **My games** — the games you host, the ones you've joined and the ones you're waiting on, behind
  a sliding switch, using the same cards as Discover.
- **Game details** — the roster, a map of the location, and a comment thread with replies the host
  can pin.
- **Join and waitlist** — join a game, or get in line when it's full. When a spot opens the person
  who has waited longest is moved onto the roster automatically.
- **Hosting** — the host edits the game's title, description, sport, skill, time, place and player
  limit in place on the page, and can remove players. Lowering the player limit moves the players
  who lose their spot to the front of the waitlist.
- **Profiles and sign-in** — a profile per user, with Google sign-in or email and password.

**Map** and **Create game** in the menu bar are placeholders and are shown disabled.

## Requirements

- **Node.js 22.18+ or 24.11+ (24 LTS recommended)** — `node --version`
- **PostgreSQL 16 or newer** — `postgres --version`

Supported platforms are macOS, Ubuntu 24.04, and Windows through WSL2 running Ubuntu 24.04.

## Setup

### 1. Install PostgreSQL

You need the PostgreSQL command-line tools (`initdb`, `pg_ctl`, `pg_isready`, `createdb`, `psql`)
on your `PATH`. Follow the section for your system, then check it worked:

```bash
pg_ctl --version
```

#### macOS

```bash
brew install postgresql@16
```

Homebrew does not put these tools on your `PATH`, so add them:

```bash
export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
```

#### Ubuntu

```bash
sudo apt install postgresql-16
```

Ubuntu puts these tools in a directory that isn't on your `PATH`, so add it:

```bash
export PATH="/usr/lib/postgresql/16/bin:$PATH"
```

Installing the package also **starts PostgreSQL as a system service**, which matters in
[step 4](#4-start-postgresql-and-create-the-database).

#### Windows

Install [WSL2](https://learn.microsoft.com/windows/wsl/install) with Ubuntu, then follow the
Ubuntu section inside it. Clone the repository into the WSL filesystem (your home directory, not
`/mnt/c`) — the rest of this guide is shell commands, and `scripts/dev.sh` is a bash script.

> If you ran an `export PATH=...` line above, add it to your `~/.bashrc` or `~/.zshrc` too, so it
> applies to new terminals.

### 2. Install dependencies

From the repository root:

```bash
npm --prefix server install && npm --prefix client install
```

This creates `server/node_modules` and `client/node_modules`, which are not committed.

### 3. Check the configuration files

The app reads two files: `server/.env` and `client/.env`.

**If you unpacked this from our submitted archive, both are already filled in — skip to
[step 4](#4-start-postgresql-and-create-the-database).** They hold the database URL, the session
secret and our Google keys, so Google sign-in and the map work straight away with nothing to set
up. Do not run the copy commands below; they would overwrite those files.

They aren't in the Git repository, because keys don't belong in version control. So if you cloned
this from GitHub instead, create them from the committed examples:

```bash
[ -f server/.env ] || cp server/.env.example server/.env
[ -f client/.env ] || cp client/.env.example client/.env
```

The defaults are enough to run the app. Two values in `server/.env` are worth knowing about:

- **`SESSION_SECRET`** — replace `your_session_secret_here` with any long random string. It signs
  the login cookie.
- **`GOOGLE_CLIENT_ID`** — set to `unused`. The server will not start without it, and that
  placeholder is fine: you sign in with an email and password instead. Replace it with a real
  client ID only if you want the Google button to work.

`client/.env` only matters for Google sign-in and the map. The app runs without changing it — see
[Google sign-in and the map](#google-sign-in-and-the-map).

### 4. Start PostgreSQL and create the database

First find out whether PostgreSQL is already running:

```bash
pg_isready -h localhost -p 5432
```

#### If it says "accepting connections"

Something is already serving port 5432 — on Ubuntu the package you just installed, on macOS
Homebrew's service or Postgres.app. Use it. A project-local database would only collide with it,
because two PostgreSQL servers cannot share a port.

On **Ubuntu**, the package creates a single role called `postgres` and none for your login, so give
yourself one first. Skip this line on macOS, where `initdb` already made your login a superuser:

```bash
sudo -u postgres createuser -s "$USER"
```

Then create the database:

```bash
createdb -h localhost sportsmeet
```

#### If it says "no response"

Nothing is running, so create a PostgreSQL instance inside the project folder. It cannot disturb
any other database on your machine, and it needs no `sudo`:

```bash
initdb -D server/.postgres
pg_ctl -D server/.postgres -l server/.postgres/logfile start
createdb -h localhost sportsmeet
```

You only run `initdb` and `createdb` once. From then on `scripts/dev.sh` starts and stops the
database for you.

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

`npx prisma db init` writes a snapshot under `server/migrations/`, so `git status` will show a
change after this step. That is expected; leave it or discard it, either is fine.

## Running the app

From the repository root:

```bash
bash scripts/dev.sh
```

This starts PostgreSQL (if it is not already running), the API on
**http://localhost:3001** and the web app on **http://localhost:5173**. Open
http://localhost:5173 and press **Ctrl+C** to stop everything. The script only stops a PostgreSQL
that it started itself, and never touches your data.

To run the pieces separately, use two terminals, each from the repository root:

```bash
cd server && npm run dev
```

```bash
cd client && npm run dev
```

The web app forwards every `/api/...` request to the API, so the client calls
`fetch('/api/games')` directly and there is no CORS setup to do. The client always takes port
**5173** and fails rather than moving to another one, because the API only accepts sign-ins coming
from that exact address.

## Signing in

The app requires you to sign in, either with Google or with an email and password.

**Email and password is the quickest**, and needs no Google account:

1. Open http://localhost:5173, which shows the sign-in page until you are signed in.
2. Click **New here? Create an account**.
3. Enter any name, any email address and a password of at least 8 characters.

That account is created in your local database and signs you in immediately. Sign back in later
with the same email and password. **Sign in with Google** also works out of the box from the
submitted archive, since it carries our Google keys.

The sample users loaded by `npm run db:seed` have no passwords, so you cannot sign in as them. They
appear as the hosts and players of the sample games.

## A five-minute walkthrough

After registering, run this once from `server/`, with the email you registered:

```bash
npm run db:demo-host -- you@example.com
```

It hands you an upcoming game to host, fills its roster, and puts two people on the waitlist behind
it. It prints the game's URL. From there:

1. **Discover** — search for `Pauley`, or filter by day and by sport. Games are grouped by start
   hour, and within an hour the nearest one comes first.
2. **My games** — your new game appears under **Hosting**. Join any other game from Discover and it
   shows up under **Joined**.
3. **Your game's page** — **Edit game** appears because you are the host. Lower the player limit by
   one and save: the player who loses the spot moves to the **front** of the waitlist.
4. **Automatic promotion** — raise the limit again, or press **Remove** on a player. The person who
   has waited longest is moved onto the roster straight away.
5. **Comments** — post a comment, reply to it, and use **Pin** on your own game to keep one at the
   top. Game 1 (http://localhost:5173/games/1) is a past game that already has a comment thread
   with a pinned message, if you would rather see a populated one.

## Google sign-in and the map

**Both are already configured in the submitted archive**, so there's nothing to do here — the
"Sign in with Google" button and the map on a game's page work as they are. This section is for
anyone running from a fresh clone of the repository.

| Variable | File | What it enables |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | `server/.env` | verifies Google sign-ins (`unused` if you don't need it) |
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

**`role "<your username>" does not exist`** — you are talking to a PostgreSQL that has no account
for your login, which is how Ubuntu's package is set up. Create one:
`sudo -u postgres createuser -s "$USER"`, then retry.

**`could not create any TCP/IP sockets`, or `pg_ctl` says it could not start the server** — another
PostgreSQL already has port 5432. You do not need a second one: follow the "accepting connections"
half of [step 4](#4-start-postgresql-and-create-the-database) instead.

**`Origin not allowed` when you try to sign in** — the web app is not on port 5173, so the API
rejects the request. Stop whatever else is using 5173 and start the client again.

**`GOOGLE_CLIENT_ID is not set in .env`** — `server/.env` is missing or incomplete. The submitted
archive includes it; from a fresh clone, make it as in
[step 3](#3-check-the-configuration-files).

**`relation "User" does not exist`** — the tables were never created. Run `npx prisma db init` in
`server/`.

**Discover shows no games** — the sample games are in the past. Run `npm run db:demo-games` in
`server/`.

**`pg_ctl: command not found`, or `scripts/dev.sh` says PostgreSQL is missing from PATH** — add the
PostgreSQL tools to your `PATH` as shown in [step 1](#1-install-postgresql).

**`PostgreSQL data directory is missing`** — nothing is serving port 5432 and there is no
project-local instance either. Run the `initdb` command from
[step 4](#4-start-postgresql-and-create-the-database).

**`Missing script: "db:reset"`** — that script does not exist. Use `npm run db:seed`.

**`prisma db update` refuses to run because of the `session` table** — that table is created by the
login session store, not by the contract, so Prisma offers to drop it. Dropping it would sign
everyone out, so apply your change with `ALTER TABLE` by hand instead.
To give everyone the change, add the same statement (with `IF NOT EXISTS`) to
`server/db/upgrade.js`, which the server runs on every start.

## Project layout

```
client/    React app (Vite), http://localhost:5173
server/    Express API + PostgreSQL, http://localhost:3001
  prisma/  the data model (contract.prisma) and the database client
  routes/  the API endpoints
  db/      seed.js, addDemoGames.js and demoHost.js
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
| `npm run db:demo-host -- <email>` | give that account an upcoming game to host, with a waitlist |
| `npx prisma db update` | apply a change you made to `prisma/contract.prisma` |
| `psql -h localhost sportsmeet` | open a SQL prompt against the database |

Re-run `npm run db:seed` whenever the data model changes, or whenever you want a clean database.
It deletes everything, including any account you registered.
