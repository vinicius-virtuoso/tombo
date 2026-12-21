import { books, copies, loans, reservations, users } from '../src/db/schema';
import { createTestApp, resetDb, TestApp } from './helpers';

let t: TestApp;
let userId: string, bookId: string, copyId: string;
const duplicated = { cause: { code: '23505' } };

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());

beforeEach(async () => {
  await resetDb(t.db);
  [{ id: userId }] = await t.db
    .insert(users)
    .values({ name: 'Ana', email: 'ana@x.com', passwordHash: 'h' })
    .returning();
  [{ id: bookId }] = await t.db
    .insert(books)
    .values({ title: 'Dom Casmurro', author: 'Machado de Assis' })
    .returning();
  [{ id: copyId }] = await t.db.insert(copies).values({ bookId, code: 'T-1' }).returning();
});

it('um aluno só tem uma reserva ativa por livro', async () => {
  await t.db.insert(reservations).values({ userId, bookId, status: 'waiting' });
  await expect(
    t.db.insert(reservations).values({ userId, bookId, status: 'waiting' }),
  ).rejects.toMatchObject(duplicated);
});

it('uma reserva expirada não impede uma nova', async () => {
  await t.db.insert(reservations).values({ userId, bookId, status: 'expired' });
  await expect(
    t.db.insert(reservations).values({ userId, bookId, status: 'waiting' }),
  ).resolves.toBeDefined();
});

it('um exemplar só está pronto para uma reserva', async () => {
  const [other] = await t.db
    .insert(users)
    .values({ name: 'Bia', email: 'bia@x.com', passwordHash: 'h' })
    .returning();
  await t.db.insert(reservations).values({ userId, bookId, copyId, status: 'ready' });
  await expect(
    t.db.insert(reservations).values({ userId: other.id, bookId, copyId, status: 'ready' }),
  ).rejects.toMatchObject(duplicated);
});

it('um exemplar só tem um empréstimo aberto', async () => {
  const two = await t.db
    .insert(reservations)
    .values([
      { userId, bookId, status: 'picked_up' },
      { userId, bookId, status: 'picked_up' },
    ])
    .returning();
  const loan = (reservationId: string) => ({
    reservationId,
    userId,
    copyId,
    loanedAt: new Date(),
    dueOn: '2026-12-24',
  });
  await t.db.insert(loans).values(loan(two[0].id));
  await expect(t.db.insert(loans).values(loan(two[1].id))).rejects.toMatchObject(duplicated);
});
