import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { sql } from 'drizzle-orm';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { loadEnv } from '../src/common/env';
import { Db, DB } from '../src/db/db';
import { TEST_DATABASE_URL } from './test-env';

export async function createTestApp(overrides: Record<string, string> = {}) {
  const env = loadEnv({
    DATABASE_URL: TEST_DATABASE_URL,
    REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
    JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres',
    JOBS_ENABLED: 'false',
    ...overrides,
  });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.forRoot(env)] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app, env);
  await app.init();
  return { app, env, db: app.get<Db>(DB), http: request(app.getHttpServer()) };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export const resetDb = (db: Db) =>
  db.execute(sql`truncate users, books, copies, reservations, loans, outbox, demo_state restart identity cascade`);
