import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'
import { configureApp } from './configure-app'

const bootstrap = async () => {
  process.loadEnvFile?.('.env')
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  configureApp(app)
  const port = Number(process.env.PORT ?? 3100)
  await app.listen(port)
  console.log(`playground-api: http://localhost:${port}/api/v1/cms/pages/<slug>`)
}

void bootstrap()
