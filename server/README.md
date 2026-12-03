# PostgreSQL Database

`initdb -D .postgres` to create the postgres database

`db` to run the database server (script from ../flake.nix)

Alternatively, to avoid using the Nix script:

`pg_ctl -D .postgres -l .postgres/logfile start` to run the database server

`createdb sportsmeet -h localhost` to initialize sportsmeet db (postgres must be running)

# Prisma ORM

`npx prisma contract emit` to update contract files when changing ./prisma/contract.prisma

`npx prisma db init` to write the tables declared by the contract to the db (postgres must be running)

# REST API

### GET /health
Returns a json object `{ ok: true }`

### PUT /resetdb
Clears the database and seeds it with a dummy state

## Users

### POST /users
Creates a new user with the given `email` and `name` attributes (email must be unique). Returns the User object (will contain their `id`)

### DELETE /users/:id
Deletes the user with the given `id`. This will delete all games they own, and it will remove them from any game they joined.

### GET /users
List of all user objects in database

### GET /users/:id
User object with given `id`

### GET /users/:id/games/owned
List of all game objects the user owns

### GET /users/:id/games/joined
List of all game objects the user has joined

### GET /users/:id/games
Object with `owned` and `joined` attributes that are lists of the games they have joined and own

## Games

### POST /games/:id/participants
Adds the user with the given `userId` as a participant of this game. Will return 409 error if the user has already joined or owns this game.

### POST /games
Creates a new game with given `sport`, `place`, `time`, `ownerId` attributes.

### DELETE /games/:id
Deletes the game with given `id`.

### GET /games
List of all game objects in database

### GET /games/:id
Game object with given id

### GET /games/:id/owner
User object that owns this game

### GET /games/:id/participants
List of User objects that have joined this game as participants

# Game Details page

The Game Details page (`client/src/GameDetails.jsx`) is served by `routes/gameDetails.js` and `routes/me.js`. They use the same Prisma models as the REST API above, under their own paths so they don't collide with `/games` and `/users` (the client reaches them as `/api/game-details`, `/api/me` and `/api/locations`). The host is the game's `owner` and is not a `GameParticipant` row, so a game's player count is its participants + 1.

The acting user is the signed-in user (`req.session.userId`, see `currentUser.js`).

## Sample data

The server adds missing sample data when it starts and every six hours after that: people, real places, and games for the next two weeks. The first time, it also adds four weeks of past games. Dates follow the current date, in Los Angeles time. It never duplicates a game, and a sample game you edit or delete stays that way (the `sample_data` table remembers what was added). `npx prisma db update` would drop that table, like `session`.

- `db/sample/games.js` is the weekly schedule, `people.js` the people, `venues.js` the places, and `load.js` the loader.
- `npm run db:seed` runs the loader without starting the server. Run it after `npx prisma db init`. `npm run db:demo-games` does the same.
- `SAMPLE_DATA=off` turns it off. It is off when `NODE_ENV=production`, unless `SAMPLE_DATA=on`; the demo accounts have no password there.
- The first run also removes the demo accounts older versions loaded, and the games they host (`db/sample/cleanup.js`).
- `PUT /resetdb` still empties the database. The sample data comes back on the next start.

### GET /game-details/:id
One game with its host, location, roster (host first) and comments (pinned first).

### PATCH /game-details/:id
Host only. Edit `sport`, `skill`, `locationId`, `maxPlayers` or `startsAt`.

### POST /game-details/:id/join, DELETE /game-details/:id/join
Join or leave as the current user. Joining locks the game row, so the last spot can't be taken twice.

### POST /game-details/:id/waitlist, DELETE /game-details/:id/waitlist
Join or leave the waitlist of a full game (409 if the game has an open spot, or you're already in or waiting). Returns `{ players, waitlist }`. When a spot opens (someone leaves, the host removes a player, or the host raises `maxPlayers`), the oldest waiting players are added to the roster and sent a `PlayerMessage`. Stored in `WaitlistEntry`.

### DELETE /game-details/:id/players/:userId
Host only. Removes a player and saves an optional `message` to them (`PlayerMessage`). Returns `{ players, waitlist }`.

### POST /game-details/:id/comments, PATCH/DELETE /game-details/:id/comments/:commentId
Comments, replies (one level deep), edit (author), pin (host) and delete (author or host).

### Email + password sign-in (alternative to Google)
- `POST /auth/register` `{ email, password, name? }` creates an account and signs in (201; 400 for a bad email or a password under 8 characters; 409 if the email is taken).
- `POST /auth/login` `{ email, password }` signs in (200). Every failure returns the same 401 `Invalid email or password`, so it doesn't reveal which emails have accounts. After 10 failed attempts for the same email and address in 15 minutes it returns 429 (kept in memory, so it resets when the server restarts).

Both require the same-origin check used by `/auth/google`. Passwords are hashed with scrypt (`services/passwords.js`) and stored in `User.passwordHash`; Google-only accounts have none. If `prisma db update` refuses because of the `session` table (created by the session store), add the column directly: `ALTER TABLE "User" ADD COLUMN "passwordHash" text;`.

### GET /me, GET /locations
The current user, and every location (for the host's edit form).
