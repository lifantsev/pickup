#!/usr/bin/env bash
set -euo pipefail

# Resolve paths relative to this file, regardless of where you run it from.
cd "$(dirname "$0")/.."

for folder in client server; do
  if [ ! -d "$folder/node_modules" ]; then
    echo "Missing dependencies. Run: npm --prefix $folder install"
    exit 1
  fi
done

if [ ! -f server/.env ]; then
  cp server/.env.example server/.env
  echo "Created server/.env using the local database defaults."
fi

if [ ! -f client/.env ]; then
  cp client/.env.example client/.env
  echo "Created client/.env. The map and Google sign-in need keys; everything else works without them."
fi

# Without a locale, PostgreSQL on macOS can stop with "postmaster became multithreaded".
if [ "$(uname)" = Darwin ]; then
  export LC_ALL="${LC_ALL:-en_US.UTF-8}"
fi

postgres_dir="$PWD/server/.postgres"

# A PostgreSQL installed as a service (Ubuntu's package, Homebrew's, Postgres.app) may already be
# serving port 5432. In that case we use it and never need a project-local data directory, so the
# checks below only apply when this script has to start one itself.
postgres_running() {
  command -v pg_isready >/dev/null 2>&1 && pg_isready -q -h localhost -p 5432 && return 0
  command -v pg_ctl >/dev/null 2>&1 && pg_ctl -D "$postgres_dir" status >/dev/null 2>&1
}

if ! postgres_running; then
  if ! command -v pg_ctl >/dev/null 2>&1; then
    echo "PostgreSQL is missing from PATH. Install PostgreSQL and make pg_ctl available."
    exit 1
  fi
  if [ ! -f "$postgres_dir/PG_VERSION" ]; then
    echo "Setting up PostgreSQL in server/.postgres..."
    initdb -D "$postgres_dir" >/dev/null
  fi
fi

server_pid=''
client_pid=''
postgres_started=false
cleanup() {
  trap - EXIT INT TERM
  [ -z "$server_pid" ] || kill "$server_pid" 2>/dev/null || true
  [ -z "$client_pid" ] || kill "$client_pid" 2>/dev/null || true
  wait 2>/dev/null || true
  if [ "$postgres_started" = true ]; then
    pg_ctl -D "$postgres_dir" -m fast -w -t 30 stop || true
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if postgres_running; then
  echo "Using the running PostgreSQL instance."
else
  echo "Starting PostgreSQL..."
  if ! pg_ctl -D "$postgres_dir" -l "$postgres_dir/logfile" -o "-k /tmp" -w -t 30 start; then
    echo "PostgreSQL failed to start. Check server/.postgres/logfile."
    exit 1
  fi
  postgres_started=true
fi

# First run only: create the database and its tables. An existing database is never changed.
# The server adds the sample data itself when it starts.
setup_status=0
(cd server && node --env-file-if-exists=.env db/setup.js) || setup_status=$?
if [ "$setup_status" -eq 10 ]; then
  echo "Creating the tables..."
  (cd server && npx prisma db init)
elif [ "$setup_status" -ne 0 ]; then
  exit 1
fi

# Run the underlying commands directly so cleanup targets the actual servers.
(cd server && exec node --env-file-if-exists=.env --watch index.js) &
server_pid=$!
(cd client && exec node node_modules/vite/bin/vite.js --port 5173 --strictPort) &
client_pid=$!

echo "Open http://localhost:5173 — press Ctrl+C to stop the development servers."
echo "PostgreSQL will also stop if this script started it. Existing database contents are preserved."

while kill -0 "$server_pid" 2>/dev/null && kill -0 "$client_pid" 2>/dev/null; do
  sleep 1
done
echo "A server stopped; shutting down the other server."
exit 1
