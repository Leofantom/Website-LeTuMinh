#!/usr/bin/env bash
# macOS / Linux setup. Needs Node.js 22 (macOS: brew install node@22).
# Library data (poems, articles, songs) is not in git: extract letuminh-data.tar.gz into .data/ first
# (mkdir -p .data && tar -xzf letuminh-data.tar.gz -C .data), then run this script.
set -euo pipefail
cd "$(dirname "$0")"

npm install --prefix tools --no-audit --no-fund
pnpm() { node "$PWD/tools/node_modules/pnpm/bin/pnpm.mjs" "$@"; }

pnpm install
node scripts/init-env.mjs
node scripts/local-db.mjs start

cd apps/letuminh-api
pnpm run prisma:generate
pnpm run db:migrate
pnpm run db:seed
if [ -f ../../.data/library-mock/content.json ]; then
  pnpm run db:import-library
else
  echo "Chưa có .data/library-mock: bỏ qua bước nạp Thơ, Bài viết, Nhạc."
fi

echo
echo "Xong. Chạy ./start.sh để mở website."
