import { bearer, createTestApp, loginAs, resetDb, TestApp } from './helpers';

let t: TestApp;
const english = /invalid|expected|required|too (small|big|large)|received|unexpected|entity|cannot/i;

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());

it('nenhum erro sai em inglês', async () => {
  await resetDb(t.db);
  const { token } = await loginAs(t, 'LIBRARIAN');
  const auth = bearer(token);
  const raw = (body: string) =>
    t.http.post('/auth/login').set('content-type', 'application/json').send(body);
  const responses = {
    camposFaltando: await t.http.post('/auth/register').send({}),
    emailEsenha: await t.http.post('/auth/register').send({ name: '', email: 'x', password: '1' }),
    tipoErrado: await t.http.post('/books').set(auth).send({ title: 1, author: 'a', pages: -1 }),
    dataErrada: await t.http.post('/books').set(auth).send({ title: 'a', author: 'a', releaseDate: 'ontem' }),
    opcaoErrada: await t.http.get('/loans?open=talvez').set(auth),
    limite: await t.http.get('/books?limit=1000'),
    uuid: await t.http.get('/books/abc'),
    json: await raw('{'),
    grande: await raw(JSON.stringify({ email: 'a'.repeat(200_000) })),
    rota: await t.http.get('/nao-existe'),
  };
  for (const [name, res] of Object.entries(responses)) {
    expect([name, res.status >= 400, res.body.message]).toEqual([
      name,
      true,
      expect.not.stringMatching(english),
    ]);
  }
});

it('o gênero concorda na mensagem de não encontrado', async () => {
  await resetDb(t.db);
  const { token } = await loginAs(t, 'LIBRARIAN');
  const res = await t.http
    .post('/reservations/00000000-0000-4000-8000-000000000000/pickup')
    .set(bearer(token));
  expect(res.body.message).toBe('Reserva não encontrada.');
});
