import { eq } from 'drizzle-orm';
import { copies } from '../src/db/schema';
import { bearer, createTestApp, loginAs, resetDb, Session, TestApp } from './helpers';

let t: TestApp;
let librarian: Session, student: Session;
const book = { title: 'Dom Casmurro', author: 'Machado de Assis' };
const createBook = (body: object, s = librarian) =>
  t.http.post('/books').set(bearer(s.token)).send(body);
const addCopy = (bookId: string, code: string) =>
  t.http.post(`/books/${bookId}/copies`).set(bearer(librarian.token)).send({ code });
const patchCopy = (id: string, state: string) =>
  t.http.patch(`/copies/${id}`).set(bearer(librarian.token)).send({ state });

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());
beforeEach(async () => {
  await resetDb(t.db);
  librarian = await loginAs(t, 'LIBRARIAN');
  student = await loginAs(t, 'STUDENT');
});

it('aluno não cadastra livro', async () => {
  const res = await createBook(book, student);
  expect(res.status).toBe(403);
  expect(res.body.code).toBe('FORBIDDEN');
});

it('lista e detalha sem login, contando só exemplares disponíveis', async () => {
  const { body } = await createBook(book);
  const first = await addCopy(body.id, 'T-1');
  await addCopy(body.id, 'T-2');
  await patchCopy(first.body.id, 'unavailable');

  const detail = await t.http.get(`/books/${body.id}`);
  expect(detail.body).toMatchObject({ title: 'Dom Casmurro', availableCopies: 1, queueSize: 0 });
  expect(detail.body.copies).toHaveLength(2);

  const list = await t.http.get('/books?limit=1');
  expect(list.body).toMatchObject({ total: 1, items: [{ id: body.id, availableCopies: 1 }] });
});

it('atualiza o livro e recusa PATCH vazio', async () => {
  const { body } = await createBook(book);
  const patch = (data: object) =>
    t.http.patch(`/books/${body.id}`).set(bearer(librarian.token)).send(data);
  expect((await patch({ title: 'Memorial de Aires' })).body.title).toBe('Memorial de Aires');
  expect((await patch({})).status).toBe(400);
});

it('id malformado dá 400 e inexistente 404', async () => {
  const bad = await t.http.get('/books/abc');
  expect(bad.status).toBe(400);
  expect(bad.body.code).toBe('VALIDATION');
  const missing = '00000000-0000-4000-8000-000000000000';
  expect((await t.http.get(`/books/${missing}`)).status).toBe(404);
  expect((await addCopy(missing, 'T-9')).status).toBe(404);
  expect((await patchCopy(missing, 'available')).status).toBe(404);
});

it('código de tombo repetido dá 409', async () => {
  const { body } = await createBook(book);
  await addCopy(body.id, 'T-1');
  const res = await addCopy(body.id, 'T-1');
  expect(res.status).toBe(409);
  expect(res.body.code).toBe('CODE_TAKEN');
});

it.each(['loaned', 'reserved'] as const)('não altera exemplar %s', async (state) => {
  const { body } = await createBook(book);
  const copy = await addCopy(body.id, 'T-1');
  await t.db.update(copies).set({ state }).where(eq(copies.id, copy.body.id));
  const res = await patchCopy(copy.body.id, 'unavailable');
  expect(res.status).toBe(409);
  expect(res.body.code).toBe('INVALID_STATE');
});

it('erros do framework também saem em português', async () => {
  expect((await t.http.get('/books/abc')).body.message).toBe('Requisição inválida.');
  expect((await t.http.get('/nao-existe')).body.message).toBe('Rota não encontrada.');
});

it('caractere nulo no texto dá 400, não 500', async () => {
  const res = await createBook({ ...book, title: 'a\u0000b' });
  expect(res.status).toBe(400);
  expect(res.body.code).toBe('VALIDATION');
});

it('busca por trecho do título ou do autor, sem diferenciar caixa', async () => {
  await createBook(book);
  await createBook({ title: 'Iracema', author: 'José de Alencar' });
  await createBook({ title: '100% Poesia', author: 'Vários' });
  const titles = async (q: string) => {
    const { body } = await t.http.get('/books').query({ q });
    expect(body.total).toBe(body.items.length);
    return body.items.map((b: { title: string }) => b.title);
  };
  expect(await titles('casm')).toEqual(['Dom Casmurro']);
  expect(await titles('ALENCAR')).toEqual(['Iracema']);
  expect(await titles('%')).toEqual(['100% Poesia']);
  expect(await titles('_')).toEqual([]);
  expect(await titles('')).toHaveLength(3);
});
