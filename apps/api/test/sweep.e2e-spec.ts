import { eq } from 'drizzle-orm';
import { books, outbox, reservations } from '../src/db/schema';
import { SweepService } from '../src/jobs/sweep.service';
import {
  bearer, createBook, createTestApp, insertLoan, loginAs, resetDb, Session, TestApp,
} from './helpers';

let t: TestApp;
let ana: Session, bia: Session;
const run = () => t.app.get(SweepService).run();
const reserve = (s: Session, bookId: string) =>
  t.http.post(`/books/${bookId}/reservations`).set(bearer(s.token));
const statusOf = async (s: Session, bookId: string) =>
  (await t.http.get('/me/reservations').set(bearer(s.token))).body.find(
    (r: { bookId: string }) => r.bookId === bookId,
  ).status;
const overdue = async () =>
  (await t.db.select().from(outbox)).filter((m) => m.dedupeKey.startsWith('overdue:'));

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());
beforeEach(async () => {
  await resetDb(t.db);
  t.clock.set('2026-12-16T15:00:00Z');
  t.mailer.sent = [];
  t.mailer.failing = false;
  ana = await loginAs(t, 'STUDENT', 0);
  bia = await loginAs(t, 'STUDENT', 1);
});

it('expira só depois de 48 h e passa a vez', async () => {
  const { bookId } = await createBook(t, 1);
  await reserve(ana, bookId);
  await reserve(bia, bookId);
  t.clock.set('2026-12-18T14:59:00Z');
  await run();
  expect(await statusOf(ana, bookId)).toBe('ready');
  t.clock.set('2026-12-18T15:00:00Z');
  await run();
  expect(await statusOf(ana, bookId)).toBe('expired');
  expect(await statusOf(bia, bookId)).toBe('ready');
});

it('promove quem deixou de estar bloqueado', async () => {
  // devolveu atrasado ontem: fica bloqueada até amanhã, com um exemplar parado
  await insertLoan(t, ana.id, '2026-12-11', '2026-12-15T15:00:00Z');
  const { bookId } = await createBook(t, 1);
  await t.db.insert(reservations).values({ userId: ana.id, bookId, status: 'waiting' });
  await run();
  expect(await statusOf(ana, bookId)).toBe('waiting');
  t.clock.set('2026-12-17T15:00:00Z');
  await run();
  expect(await statusOf(ana, bookId)).toBe('ready');
});

it('um aviso de atraso por empréstimo, mesmo rodando várias vezes e em dias diferentes', async () => {
  await insertLoan(t, ana.id, '2026-12-14');
  await run();
  await run();
  t.clock.set('2026-12-20T15:00:00Z');
  await run();
  expect(await overdue()).toHaveLength(1);
  expect(t.mailer.sent).toHaveLength(1);
});

it('duas varreduras em paralelo não enviam em dobro', async () => {
  await insertLoan(t, ana.id, '2026-12-14');
  await insertLoan(t, bia.id, '2026-12-14');
  await Promise.all([run(), run()]);
  await run();
  expect(t.mailer.sent).toHaveLength(2);
});

it('falha no envio é registrada e para na quinta tentativa', async () => {
  await insertLoan(t, ana.id, '2026-12-14');
  t.mailer.failing = true;
  for (let i = 0; i < 7; i++) await run();
  const [message] = await overdue();
  expect(message).toMatchObject({ attempts: 5, sentAt: null, lastError: 'smtp fora do ar' });
  t.mailer.failing = false;
  await run();
  expect(t.mailer.sent).toHaveLength(0);
});

it('título com HTML vai como texto puro', async () => {
  const { bookId } = await createBook(t, 1);
  await t.db.update(books).set({ title: '<b>x</b>' }).where(eq(books.id, bookId));
  await reserve(ana, bookId);
  await run();
  expect(t.mailer.sent).toEqual([
    {
      to: 'student0@teste.local',
      subject: 'Seu livro está reservado: <b>x</b>',
      text: expect.stringContaining('"<b>x</b>"'),
    },
  ]);
});
