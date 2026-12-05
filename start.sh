#!/usr/bin/env bash
# macOS / Linux: database, API + website (http://localhost:3100) and admin (http://localhost:5176/admin).
cd "$(dirname "$0")"
exec node scripts/dev-site.mjs
