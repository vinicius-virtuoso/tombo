import 'reflect-metadata';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadEnv } from './common/env';
import { buildOpenApi } from './openapi-doc';

async function main() {
  // nada se conecta: o pool é preguiçoso e os jobs ficam desligados
  const env = loadEnv({
    DATABASE_URL: 'postgres://x:x@localhost:5432/x',
    REDIS_URL: 'redis://localhost:6379',
    JWT_SECRET: 'x'.repeat(32),
    JOBS_ENABLED: 'false',
  });
  const app = await NestFactory.create(AppModule.forRoot(env), { logger: ['error'] });
  const file = resolve(__dirname, '../openapi.json');
  writeFileSync(file, JSON.stringify(buildOpenApi(app), null, 2) + '\n');
  await app.close();
}

void main();
