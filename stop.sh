#!/usr/bin/env bash
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3001}"

echo "Stopping OpenSEO..."

# Check and kill PID file
if [ -f "$DIR/open-seo.pid" ]; then
  PID=$(cat "$DIR/open-seo.pid")
  if ps -p "$PID" > /dev/null 2>&1; then
    kill "$PID" 2>/dev/null || true
    echo "Stopped process (PID: $PID)."
  fi
  rm -f "$DIR/open-seo.pid"
fi

# Clean any process holding the port
PORT_PID=$(lsof -ti:"$PORT" 2>/dev/null || true)
if [ -n "$PORT_PID" ]; then
  kill -9 $PORT_PID 2>/dev/null || true
  echo "Cleared port $PORT (PID: $PORT_PID)."
fi

echo "OpenSEO is stopped."
