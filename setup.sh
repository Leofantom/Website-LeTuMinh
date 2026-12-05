#!/usr/bin/env bash
# macOS / Linux setup. Needs Node.js 22 (macOS: brew install node@22).
# Library data (poems, articles, songs) is not in git: extract letuminh-data.tar.gz into .data/ first
# (mkdir -p .data && tar -xzf letuminh-data.tar.gz -C .data), then run this script.
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$PWD"

if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)' 2>/dev/null; then
  echo "Cần Node.js 22.13 trở lên (máy đang có: $(node -v 2>/dev/null || echo 'chưa cài'))."
  echo "Cài bằng Homebrew: brew install node@22 && brew link --overwrite --force node@22"
  echo "hoặc tải bản LTS tại https://nodejs.org rồi chạy lại ./setup.sh"
  exit 1
fi

npm install --prefix tools --no-audit --no-fund
pnpm() { node "$ROOT/tools/node_modules/pnpm/bin/pnpm.mjs" "$@"; }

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
