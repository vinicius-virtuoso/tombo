import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BookDetailDto, BookListDto, MyReservationDto, ReservationCreatedDto } from '../src/common/responses';
import { buildOpenApi } from '../src/openapi-doc';
import { bearer, createBook, createTestApp, loginAs, resetDb, TestApp } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any */
let t: TestApp;
let doc: any;
let operations: [string, any][];

beforeAll(async () => {
  t = await createTestApp();
  doc = buildOpenApi(t.app);
  operations = Object.entries<any>(doc.paths).flatMap(([path, methods]) =>
    Object.entries<any>(methods).map(([m, op]) => [`${m.toUpperCase()} ${path}`, op] as [string, any]),
  );
});
afterAll(() => t.app.close());

it('documenta as 21 operações com resumo, tag e resposta', () => {
  expect(operations).toHaveLength(21);
  for (const [name, op] of operations) {
    expect([name, Boolean(op.summary && op.tags?.length && op.operationId)]).toEqual([name, true]);
    const ok = Object.keys(op.responses).find((s) => s.startsWith('2'))!;
    const hasSchema = ok === '204' || Boolean(op.responses[ok].content?.['application/json']?.schema);
    expect([name, hasSchema]).toEqual([name, true]);
  }
});

it('marca o papel exigido e o bearer nas rotas protegidas', () => {
  const op = Object.fromEntries(operations);
  expect(op['POST /books']).toMatchObject({ 'x-role': 'LIBRARIAN', security: [{ bearer: [] }] });
  expect(op['POST /books/{id}/reservations']['x-role']).toBe('STUDENT');
  expect(op['GET /books'].security).toBeUndefined();
});

it('o arquivo versionado está atualizado (rode pnpm openapi)', () => {
  const committed = JSON.parse(readFileSync(resolve(__dirname, '../openapi.json'), 'utf8'));
  expect(committed).toEqual(JSON.parse(JSON.stringify(doc)));
});

it('as respostas reais batem com os esquemas documentados', async () => {
  await resetDb(t.db);
  const ana = await loginAs(t, 'STUDENT', 0);
  const bia = await loginAs(t, 'STUDENT', 1);
  const { bookId } = await createBook(t, 1);
  const reserve = (s: typeof ana) =>
    t.http.post(`/books/${bookId}/reservations`).set(bearer(s.token));
  ReservationCreatedDto.schema.strict().parse((await reserve(ana)).body);
  ReservationCreatedDto.schema.strict().parse((await reserve(bia)).body);
  const mine = await t.http.get('/me/reservations').set(bearer(bia.token));
  MyReservationDto.schema.strict().parse(mine.body[0]);
  BookDetailDto.schema.strict().parse((await t.http.get(`/books/${bookId}`)).body);
  BookListDto.schema.strict().parse((await t.http.get('/books')).body);
});
