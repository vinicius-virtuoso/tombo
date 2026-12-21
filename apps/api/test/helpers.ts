import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { eq, sql } from 'drizzle-orm';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { Mail, Mailer } from '../src/mail/mailer';
import { Clock } from '../src/common/clock';
import { loadEnv } from '../src/common/env';
import type { Role } from '../src/auth/auth.decorators';
import { Db, DB } from '../src/db/db';
import { books, copies, loans, reservations, users } from '../src/db/schema';
import { TEST_DATABASE_URL } from './test-env';

export class FakeClock extends Clock {
  private current = new Date('2026-12-16T15:00:00Z'); // quarta-feira
  now() {
    return new Date(this.current);
  }
  set(iso: string) {
    this.current = new Date(iso);
  }
}

export class FakeMailer extends Mailer {
  sent: Mail[] = [];
  failing = false;
  async send(mail: Mail) {
    if (this.failing) throw new Error('smtp fora do ar');
    this.sent.push(mail);
  }
}

export async function createTestApp(overrides: Record<string, string> = {}) {
  const env = loadEnv({
    DATABASE_URL: TEST_DATABASE_URL,
    REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
    JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres',
    JOBS_ENABLED: 'false',
    ...overrides,
  });
  const clock = new FakeClock();
  const mailer = new FakeMailer();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule.forRoot(env)] })
    .overrideProvider(Clock)
    .useValue(clock)
    .overrideProvider(Mailer)
    .useValue(mailer)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app, env);
  await app.init();
  return { app, env, clock, mailer, db: app.get<Db>(DB), http: request(app.getHttpServer()) };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export const resetDb = (db: Db) =>
  db.execute(sql`truncate users, books, copies, reservations, loans, outbox, demo_state, sessions restart identity cascade`);

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function loginAs(t: TestApp, role: Role, n = 0) {
  const email = `${role.toLowerCase()}${n}@teste.local`;
  const [user] = await t.db
    .insert(users)
    .values({ name: `${role} ${n}`, email, passwordHash: 'sem-login', role })
    .returning();
  const token = await t.app.get(JwtService).signAsync({ sub: user.id, role });
  return { id: user.id, token };
}

export type Session = Awaited<ReturnType<typeof loginAs>>;

let sequence = 0;

export async function createBook(t: TestApp, quantity: number) {
  const n = ++sequence;
  const [book] = await t.db.insert(books).values({ title: `Livro ${n}`, author: 'Autor' }).returning();
  const copyIds: string[] = [];
  for (let i = 0; i < quantity; i++) {
    const [copy] = await t.db.insert(copies).values({ bookId: book.id, code: `T-${n}-${i}` }).returning();
    copyIds.push(copy.id);
  }
  return { bookId: book.id, copyIds };
}

/** Empréstimo direto no banco, em um livro à parte. */
export async function insertLoan(t: TestApp, userId: string, dueOn: string, returnedAt?: string) {
  const { bookId, copyIds } = await createBook(t, 1);
  const [reservation] = await t.db
    .insert(reservations)
    .values({ userId, bookId, copyId: copyIds[0], status: 'picked_up' })
    .returning();
  if (!returnedAt) await t.db.update(copies).set({ state: 'loaned' }).where(eq(copies.id, copyIds[0]));
  await t.db.insert(loans).values({
    reservationId: reservation.id,
    userId,
    copyId: copyIds[0],
    loanedAt: t.clock.now(),
    dueOn,
    returnedAt: returnedAt ? new Date(returnedAt) : null,
  });
}
