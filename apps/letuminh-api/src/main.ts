import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { configureApp } from './configure-app'
import { loadEnv } from './env'

const bootstrap = async () => {
  loadEnv()
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] })
  configureApp(app)
  const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3100)
  await app.listen(port, process.env.HOST ?? '127.0.0.1')
  console.log(`Website: http://localhost:${port}`)
}

void bootstrap()
