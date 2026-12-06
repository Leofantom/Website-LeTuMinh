# Vibe Host (Mắt Bão) / any Docker host: website + API + admin in one container on port 3000.
FROM node:22-bookworm-slim

RUN apt-get update && apt-get upgrade -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/* \
  && corepack enable

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch --frozen-lockfile
COPY . .
RUN pnpm install --frozen-lockfile --offline \
  && pnpm --filter letuminh-api run prisma:generate \
  && pnpm --filter letuminh-admin run build

ENV NODE_ENV=production \
    PRISMA_HIDE_UPDATE_MESSAGE=1 \
    HOST=0.0.0.0 \
    PORT=3000 \
    STORAGE=disk \
    MEDIA_DIR=/app/data
# Uploaded images. Mount the host's persistent storage here (Vibe Host: Cài đặt → Thư mục lưu trữ riêng).
RUN mkdir -p /app/data
EXPOSE 3000

CMD ["sh", "docker-entrypoint.sh"]
