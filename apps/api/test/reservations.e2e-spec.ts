import { and, eq } from 'drizzle-orm';
import { copies, outbox, reservations } from '../src/db/schema';
import {
  bearer, createBook, createTestApp, insertLoan, loginAs, resetDb, Session, TestApp,
} from './helpers';

let t: TestApp;
let ana: Session, bia: Session, caio: Session, librarian: Session;

const reserve = (s: Session, bookId: string) =>
  t.http.post(`/books/${bookId}/reservations`).set(bearer(s.token));
const cancel = (s: Session, id: string) => t.http.delete(`/reservations/${id}`).set(bearer(s.token));
const mine = async (s: Session) =>
  (await t.http.get('/me/reservations').set(bearer(s.token))).body;
const students = (n: number, from = 10) =>
  Promise.all([...Array(n)].map((_, i) => loginAs(t, 'STUDENT', from + i)));

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());
beforeEach(async () => {
  await resetDb(t.db);
  t.clock.set('2026-12-16T15:00:00Z');
  [ana, bia, caio] = await students(3, 0);
  librarian = await loginAs(t, 'LIBRARIAN');
});

it('com exemplar livre a reserva já nasce pronta por 48 h e gera aviso', async () => {
  const { bookId } = await createBook(t, 1);
  const res = await reserve(ana, bookId);
  expect(res.status).toBe(201);
  expect(res.body).toEqual({
    id: expect.any(String),
    status: 'ready',
    position: null,
    expiresAt: '2026-12-18T15:00:00.000Z',
  });
  const messages = await t.db.select().from(outbox);
  expect(messages).toMatchObject([
    { dedupeKey: `ready:${res.body.id}`, recipient: 'student0@teste.local' },
  ]);
});

it('10 pedidos simultâneos para 1 exemplar: 1 pronta e 9 na fila, sem posição repetida', async () => {
  const { bookId } = await createBook(t, 1);
  const all = await students(10);
  const res = await Promise.all(all.map((s) => reserve(s, bookId)));
  expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
  expect(res.filter((r) => r.body.status === 'ready')).toHaveLength(1);
  const positions = res.map((r) => r.body.position).filter(Boolean);
  expect(positions.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

it('o mesmo aluno 5 vezes em paralelo consegue uma reserva só', async () => {
  const { bookId } = await createBook(t, 3);
  const res = await Promise.all([...Array(5)].map(() => reserve(ana, bookId)));
  expect(res.map((r) => r.status).sort()).toEqual([201, 409, 409, 409, 409]);
  expect(res.find((r) => r.status === 409)!.body.code).toBe('ALREADY_ACTIVE');
});

it('bibliotecário não reserva e livro inexistente dá 404', async () => {
  const { bookId } = await createBook(t, 1);
  expect((await reserve(librarian, bookId)).status).toBe(403);
  expect((await reserve(ana, '00000000-0000-4000-8000-000000000000')).status).toBe(404);
});

it.each([
  ['com atraso em aberto', '2026-12-14', undefined, 403],
  ['que vence hoje', '2026-12-16', undefined, 201],
  ['devolvido com atraso ontem', '2026-12-11', '2026-12-15T15:00:00Z', 403],
  ['devolvido com atraso há 2 dias', '2026-12-11', '2026-12-14T15:00:00Z', 201],
  ['devolvido no prazo', '2026-12-15', '2026-12-15T15:00:00Z', 201],
])('aluno com empréstimo %s', async (_, dueOn, returnedAt, status) => {
  await insertLoan(t, ana.id, dueOn, returnedAt);
  const { bookId } = await createBook(t, 1);
  const res = await reserve(ana, bookId);
  expect(res.status).toBe(status);
  if (status === 403) expect(res.body.code).toBe('BLOCKED');
});

it('cancelar a reserva pronta passa o exemplar ao próximo', async () => {
  const { bookId } = await createBook(t, 1);
  const first = await reserve(ana, bookId);
  await reserve(bia, bookId);
  expect((await cancel(ana, first.body.id)).status).toBe(204);
  expect(await mine(bia)).toMatchObject([{ status: 'ready' }]);
  expect((await cancel(ana, first.body.id)).status).toBe(409);
});

it('bloqueado na fila é pulado e mantém o lugar', async () => {
  const { bookId } = await createBook(t, 1);
  const first = await reserve(ana, bookId);
  await reserve(bia, bookId);
  await reserve(caio, bookId);
  await insertLoan(t, bia.id, '2026-12-14');
  const seqOf = async () =>
    (await t.db.select().from(reservations)
      .where(and(eq(reservations.userId, bia.id), eq(reservations.bookId, bookId))))[0].seq;
  const before = await seqOf();

  await cancel(ana, first.body.id);

  expect(await mine(caio)).toMatchObject([{ status: 'ready' }]);
  expect((await mine(bia)).find((r: { bookId: string }) => r.bookId === bookId))
    .toMatchObject({ status: 'waiting', position: 1 });
  expect(await seqOf()).toBe(before);
});

it('exemplar novo ou recuperado atende o primeiro da fila', async () => {
  const { bookId, copyIds } = await createBook(t, 1);
  const patch = (state: string) =>
    t.http.patch(`/copies/${copyIds[0]}`).set(bearer(librarian.token)).send({ state });
  await patch('unavailable');
  await reserve(ana, bookId);
  await reserve(bia, bookId);
  await patch('available');
  expect(await mine(ana)).toMatchObject([{ status: 'ready' }]);
  await t.http.post(`/books/${bookId}/copies`).set(bearer(librarian.token)).send({ code: 'NOVO' });
  expect(await mine(bia)).toMatchObject([{ status: 'ready' }]);
});

it('não cancela reserva de outro aluno', async () => {
  const { bookId } = await createBook(t, 1);
  const { body } = await reserve(ana, bookId);
  expect((await cancel(bia, body.id)).status).toBe(404);
});

it('bibliotecário lista as reservas prontas para retirada', async () => {
  const { bookId } = await createBook(t, 1);
  await reserve(ana, bookId);
  await reserve(bia, bookId);
  const res = await t.http.get('/reservations?status=ready').set(bearer(librarian.token));
  expect(res.body.items).toMatchObject([{ userName: 'STUDENT 0', copyCode: expect.any(String) }]);
});

it('cancelamento e pedido novo em paralelo nunca deixam exemplar parado com fila', async () => {
  for (let round = 0; round < 20; round++) {
    await resetDb(t.db);
    const [a, b] = await students(2);
    const { bookId } = await createBook(t, 1);
    const first = await reserve(a, bookId);
    await Promise.all([cancel(a, first.body.id), reserve(b, bookId)]);
    const [copy] = await t.db.select().from(copies).where(eq(copies.bookId, bookId));
    expect(copy.state).toBe('reserved');
    expect(await mine(b)).toMatchObject([{ status: 'ready' }]);
  }
});

it('devolução e pedido novo em paralelo nunca deixam exemplar parado com fila', async () => {
  for (let round = 0; round < 20; round++) {
    await resetDb(t.db);
    const [a, b] = await students(2);
    const staff = await loginAs(t, 'LIBRARIAN');
    const { bookId } = await createBook(t, 1);
    const first = await reserve(a, bookId);
    const loan = await t.http.post(`/reservations/${first.body.id}/pickup`).set(bearer(staff.token));
    const [returned] = await Promise.all([
      t.http.post(`/loans/${loan.body.loanId ?? loan.body.id}/return`).set(bearer(staff.token)),
      reserve(b, bookId),
    ]);
    expect(returned.status).toBe(200);
    const [copy] = await t.db.select().from(copies).where(eq(copies.bookId, bookId));
    expect(copy.state).toBe('reserved');
    expect(await mine(b)).toMatchObject([{ status: 'ready' }]);
  }
});
