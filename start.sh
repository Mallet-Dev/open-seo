#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

export PATH="/Users/firstlast/.local/bin:$PATH"
PORT="${PORT:-3001}"

mkdir -p "$DIR/logs"

# Check if already running
if [ -f "$DIR/open-seo.pid" ]; then
  PID=$(cat "$DIR/open-seo.pid")
  if ps -p "$PID" > /dev/null 2>&1; then
    echo "OpenSEO is already running (PID: $PID) on http://localhost:$PORT"
    exit 0
  fi
fi

# Free port if bound
EXISTING_PID=$(lsof -ti:"$PORT" 2>/dev/null || true)
if [ -n "$EXISTING_PID" ]; then
  echo "Clearing existing process on port $PORT (PID $EXISTING_PID)..."
  kill -9 $EXISTING_PID 2>/dev/null || true
  sleep 1
fi

# Ensure migrations and build exist
if [ ! -f "$DIR/dist/server/wrangler.json" ]; then
  echo "Initial build in progress..."
  npx pnpm run db:migrate:local > "$DIR/logs/migrate.log" 2>&1
  npx pnpm run build > "$DIR/logs/build.log" 2>&1
fi

echo "Starting OpenSEO on http://localhost:$PORT..."
nohup npx pnpm exec vite preview --host 0.0.0.0 --port "$PORT" > "$DIR/logs/app.log" 2>&1 &
PID=$!
echo $PID > "$DIR/open-seo.pid"

# Wait for server to become responsive
READY=0
for i in {1..15}; do
  sleep 1
  if curl -s -f -o /dev/null "http://localhost:$PORT"; then
    READY=1
    break
  fi
done

if [ $READY -eq 1 ]; then
  echo "OpenSEO is running at http://localhost:$PORT (PID: $PID)"
  echo "Logs: $DIR/logs/app.log"
else
  echo "OpenSEO started (PID: $PID), but port $PORT is taking longer to respond."
  echo "Check $DIR/logs/app.log for details."
fi
