import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from '../src/app.module'
import { loadEnv } from '../src/env'
import { runSeed } from './run-seed'

const main = async () => {
  loadEnv()
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  if (await runSeed(app)) console.log('Đã nhập và xuất bản nội dung trang chủ.')
  await app.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
