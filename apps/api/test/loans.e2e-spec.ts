import { eq } from 'drizzle-orm';
import { copies, loans, reservations } from '../src/db/schema';
import {
  bearer, createBook, createTestApp, insertLoan, loginAs, resetDb, Session, TestApp,
} from './helpers';

let t: TestApp;
let ana: Session, bia: Session, librarian: Session;

const reserve = (s: Session, bookId: string) =>
  t.http.post(`/books/${bookId}/reservations`).set(bearer(s.token));
const pickup = (id: string, s = librarian) =>
  t.http.post(`/reservations/${id}/pickup`).set(bearer(s.token));
const giveBack = (id: string, body: object = {}, s = librarian) =>
  t.http.post(`/loans/${id}/return`).set(bearer(s.token)).send(body);
const copyState = async (id: string) =>
  (await t.db.select().from(copies).where(eq(copies.id, id)))[0].state;

async function ready() {
  const { bookId, copyIds } = await createBook(t, 1);
  const { body } = await reserve(ana, bookId);
  return { bookId, copyId: copyIds[0], reservationId: body.id as string };
}

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());
beforeEach(async () => {
  await resetDb(t.db);
  t.clock.set('2026-12-16T15:00:00Z');
  ana = await loginAs(t, 'STUDENT', 0);
  bia = await loginAs(t, 'STUDENT', 1);
  librarian = await loginAs(t, 'LIBRARIAN');
});

it('a retirada cria o empréstimo com o prazo', async () => {
  const r = await ready();
  const res = await pickup(r.reservationId);
  expect(res.status).toBe(201);
  expect(res.body).toEqual({ id: expect.any(String), dueOn: '2026-12-21' });
  expect(await copyState(r.copyId)).toBe('loaned');
  const [row] = await t.db.select().from(reservations).where(eq(reservations.id, r.reservationId));
  expect(row.status).toBe('picked_up');
});

it('duas retiradas em paralelo: uma passa, a outra dá 409', async () => {
  const r = await ready();
  const res = await Promise.all([pickup(r.reservationId), pickup(r.reservationId)]);
  expect(res.map((x) => x.status).sort()).toEqual([201, 409]);
  expect(await t.db.select().from(loans)).toHaveLength(1);
});

it('recusa retirada de reserva vencida que a varredura ainda não processou', async () => {
  const r = await ready();
  t.clock.set('2026-12-18T15:00:00Z');
  const res = await pickup(r.reservationId);
  expect(res.status).toBe(409);
  expect(res.body.code).toBe('INVALID_STATE');
});

it('recusa retirada de aluno que ficou bloqueado', async () => {
  const r = await ready();
  await insertLoan(t, ana.id, '2026-12-14');
  expect((await pickup(r.reservationId)).body.code).toBe('BLOCKED');
});

it('a devolução preserva o histórico e passa o exemplar ao próximo', async () => {
  const r = await ready();
  await reserve(bia, r.bookId);
  const loan = await pickup(r.reservationId);
  const res = await giveBack(loan.body.id);
  expect(res.status).toBe(200);
  const [row] = await t.db.select().from(loans);
  expect(row.returnedAt).toEqual(new Date('2026-12-16T15:00:00Z'));
  expect(await copyState(r.copyId)).toBe('reserved');
  expect((await giveBack(loan.body.id)).status).toBe(409);
});

it('devolução com exemplar perdido ou danificado não promove a fila', async () => {
  const r = await ready();
  await reserve(bia, r.bookId);
  const loan = await pickup(r.reservationId);
  await giveBack(loan.body.id, { condition: 'unavailable' });
  expect(await copyState(r.copyId)).toBe('unavailable');
});

it('aluno não retira nem devolve', async () => {
  const r = await ready();
  expect((await pickup(r.reservationId, ana)).status).toBe(403);
  const loan = await pickup(r.reservationId);
  expect((await giveBack(loan.body.id, {}, ana)).status).toBe(403);
});

it('cada um vê os próprios empréstimos; o bibliotecário vê os abertos', async () => {
  const r = await ready();
  await pickup(r.reservationId);
  const own = await t.http.get('/me/loans').set(bearer(ana.token));
  expect(own.body).toMatchObject([{ dueOn: '2026-12-21', returnedAt: null }]);
  expect((await t.http.get('/me/loans').set(bearer(bia.token))).body).toEqual([]);
  const all = await t.http.get('/loans?open=true').set(bearer(librarian.token));
  expect(all.body.items).toMatchObject([{ userName: 'STUDENT 0' }]);
});

it('devolve sem corpo na requisição, assumindo que o exemplar está bom', async () => {
  const r = await ready();
  const loan = await pickup(r.reservationId);
  const res = await t.http.post(`/loans/${loan.body.id}/return`).set(bearer(librarian.token));
  expect(res.status).toBe(200);
  expect(await copyState(r.copyId)).toBe('available');
});
