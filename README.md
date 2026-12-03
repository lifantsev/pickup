# pickup

UCLA CS 35L project: a web app for finding, hosting and joining pickup games around UCLA.

- [setup](#setup), [running the app](#running-the-app), [signing in](#signing-in)

## Features

### Dynamic data
The `Discover`, `My Games`, and `Create Game` pages all use dynamic user and games data from the tables in our postgres database.

### Upload from Client to Backend
Users can create & join games, create comments, edit profiles, and add game locations, all of which update data in the backend postgres database. Roster changes use atomic postgres transactions that prevent race conditions.

### Meaningful search
The Discover page has fuzzy search of games by title, sport, location, address, skill and notes. 

### Security
When the user creates an account, we using hashing and salting with scrypt to store sensitive data. Google SSO is also an option.

### Code Written by us on Front & Back End
We didn't use any backend-as-a-service. All the code was written by our team.

### Additional Features

#### Waitlists with automatic promotion
Waitlists are sorted by longest waiting time, and players are automatically added whenever a new spot opens up.

#### Host Tools
Edit all game fields, remove players, or cancel the game.

#### Geocoding
When creating a new game at a new location, the user-provided address is geocoded to coordinates and canonicalized, using the Google Maps API.

#### Threaded Comments with Pinning
Each game has a comment section that supports replies and edits. The host can pin important comments.

#### Profiles and Onboarding
When creating a new account, users are prompted to set a name, bio, home location and skill levels per sport. Users can browse other players' profiles and see this info.

#### Map and Distance
On the Discover page, games are plotted on a map. With location permissions, they sort by distance and filter by radius.

## Requirements

- Node.js 22.18+ or 24.11+ (24 LTS recommended) - `node --version`
- PostgreSQL 16 or newer - `postgres --version`

## Setup

### 1. Install PostgreSQL

You need the PostgreSQL command-line tools (`initdb`, `pg_ctl`, `pg_isready`, `createdb`, `psql`) on your `PATH`. Install postgresql using your package manager of choice (for brew `brew install postgresql@16`), then check that your shell finds them:

```bash
pg_ctl --version
```

### 2. Install Node dependencies

From the repository root:

```bash
npm --prefix server install
npm --prefix client install
```

### 3. Setup .env

The app reads two files: `server/.env` and `client/.env`.

**If you unpacked this from our submitted archive, both are already filled in - skip to
[step 4](#4-start-postgresql-and-create-the-database).**

If the .env files aren't present, copy them from the examples.

```bash
[ -f server/.env ] || cp server/.env.example server/.env
[ -f client/.env ] || cp client/.env.example client/.env
```

The defaults are enough to run the app, but for full functionality, these are the values to populate:

#### server/.env

- **`SESSION_SECRET`** Use any long random string. It signs the login cookie.
- **`GOOGLE_CLIENT_ID`:** Used for Google OAUTH (SSO), should end in `.apps.googleusercontent.com`. Set to `unused` if you don't have one, and just use the email/password sign in instead.

#### client/.env

- **`VITE_GOOGLE_CLIENT_ID`:** Same as google client id from server/.env
- **`VITE_GOOGLE_MAPS_API_KEY` & `VITE_GOOGLE_MAP_ID`:** Google maps API keys, from [Google Cloud console](https://console.cloud.google.com/apis/credentials). Require the Maps Javascript API and the Maps Geocoding API.

### 4. Start PostgreSQL and create the database

First find out whether PostgreSQL is already running:

```bash
pg_isready -h localhost -p 5432
```

If it says `no response`, start up a local postgres server:

```bash
initdb -D server/.postgres
pg_ctl -D server/.postgres -l server/.postgres/logfile -o "-k $(pwd)/server/.postgres" start
```

Once the postgres server is up, create the database:

```bash
createdb -h localhost sportsmeet
```

Only run `initdb` and `createdb` once.

### 5. Create the tables and load the sample data

```bash
cd server
npx prisma db init    # reinitializes the db based on the `server/prisma/contract.prisma`
npm run db:seed       # add the sample people, places and games; never deletes your data
npm run db:demo-games # same as db:seed, so you can skip it

# run this after signing in (see `Signing in` section):
# npm run db:demo-host -- user@gmail.com # add a sample game to the specified user
```

The server also adds any missing sample data each time it starts, so there are always games for the next two weeks. Every command here is safe to run again. To turn sample data off, set `SAMPLE_DATA=off` in `server/.env`. It's off when `NODE_ENV=production`, unless you set `SAMPLE_DATA=on`.

On macOS, if PostgreSQL stops with `postmaster became multithreaded during startup`, run `export LC_ALL=en_US.UTF-8` and start it again.

## Running the app

From the repository root:

```bash
bash scripts/dev.sh # ensures db is running, and starts up both server & client
```

On a fresh clone this also does steps 4 and 5 for you, so after step 2 it's the only command you need.

Alternatively, to run the pieces separately:

```bash
# check if db is running
pg_isready -h localhost -p 5432
# if not, start it:
pg_ctl -D server/.postgres -l server/.postgres/logfile -o "-k $(pwd)/server/.postgres" start
```

```bash
# start the server (requires that the database is running)
cd server && npm run dev
```

```bash
# start the client (requires that the server is running)
cd client && npm run dev
```

## Signing in

The sample data includes two accounts you can use right away. The password for both is `pickup-demo`.

| Email | What you'll see |
| --- | --- |
| `marcus.bell@sportsmeet.test` | Hosts several games, one of them full with a waitlist |
| `hannah.cho@sportsmeet.test` | Hosts a game, has joined several more, and is on a waitlist |

A new account starts with no games of its own.

If you set up the GOOGLE_CLIENT_ID API keys, you can sign in with google. If not you can always create a new account with email and password by clicking `New here? Create an account`.

Once you sign in, use this script to add a game to your account, with a prefilled roster. That way you can test out the functionality of the `my games` page.

```bash
cd server
npm run db:demo-host -- you@example.com # use your SSO gmail, or the email you signed in with
```
