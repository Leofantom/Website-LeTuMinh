#!/bin/sh
set -e
cd /app/apps/letuminh-api
mkdir -p "${MEDIA_DIR:-/app/data/media}"
node node_modules/prisma/build/index.js migrate deploy
exec node node_modules/tsx/dist/cli.mjs src/main.ts
