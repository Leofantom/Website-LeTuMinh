import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** Áp migration vào DB test (cms_test) trước khi chạy e2e. Cần `pnpm db:up` (Docker). */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://cms:cms@localhost:54329/cms_test'
  try {
    execSync('npx prisma migrate deploy', {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: { ...process.env, DATABASE_URL: url },
      stdio: 'pipe',
    })
  } catch (error) {
    const out = (error as { stderr?: Buffer; stdout?: Buffer }).stderr?.toString() ?? String(error)
    throw new Error(
      `[playground-api e2e] Không kết nối/migrate được DB test ${url}. Chạy "pnpm db:up" ở thư mục gốc trước.\n${out}`,
    )
  }
}
