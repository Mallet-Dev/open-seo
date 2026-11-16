#!/usr/bin/env bash
PORT="${PORT:-3001}"
PORT_PID=$(lsof -ti:"$PORT" 2>/dev/null || true)

if [ -n "$PORT_PID" ]; then
  HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:$PORT" || echo "failed")
  echo "OpenSEO status: RUNNING (PID: $PORT_PID)"
  echo "URL: http://localhost:$PORT"
  echo "HTTP Response: $HTTP_STATUS"
else
  echo "OpenSEO status: STOPPED"
fi
