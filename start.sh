#!/usr/bin/env bash
# macOS / Linux: database, API + website (http://localhost:3100) and admin (http://localhost:5176/admin).
cd "$(dirname "$0")"

# A run that was not stopped with Ctrl+C keeps these ports and serves the old code.
for port in 3100 5176; do
  pids=$(lsof -a -c node -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "Tắt website cũ còn chạy ở cổng $port"
    kill $pids 2>/dev/null || true
  fi
done
sleep 1

exec node scripts/dev-site.mjs
