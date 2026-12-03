# pickup

UCLA CS 35L project: a web app for finding, hosting and joining pickup games around UCLA.

- [setup](#setup), [running the app](#running-the-app), [signing in](#signing-in)

## Features

TODO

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
npx prisma db init    # reinitilizes the db based on the `server/prisma/contract.prisma`
npm run db:seed       # clear the db and add sample data
npm run db:demo-games # add sample games around the current date

# run this after signing in (see `Signing in` section):
# npm run db:demo-host -- user@gmail.com # add a sample game to the specified user
```

## Running the app

From the repository root:

```bash
bash scripts/dev.sh # ensures db is running, and starts up both server & client
```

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

If you set up the GOOGLE_CLIENT_ID API keys, you can sign in with google. If not you can always create a new account with email and password by clicking `New here? Create an account`.

Once you sign in, use this script to add a game to your account, with a prefilled roster. That way you can test out the functionality of the `my games` page.

```bash
cd server
npm run db:demo-host -- you@example.com # use your SSO gmail, or the email you signed in with
