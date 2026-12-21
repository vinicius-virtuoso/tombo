import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { loadEnv } from './common/env';

async function bootstrap() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const env = loadEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(env));
  configureApp(app, env);
  await app.listen(env.PORT, '0.0.0.0');
}

void bootstrap();
