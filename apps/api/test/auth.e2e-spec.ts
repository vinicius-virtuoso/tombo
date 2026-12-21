import { eq } from 'drizzle-orm';
import { users } from '../src/db/schema';
import { bearer, createTestApp, resetDb, TestApp } from './helpers';

let t: TestApp;
const ana = { name: 'Ana', email: 'ana@x.com', password: 'senha-segura' };
const register = (body: object) => t.http.post('/auth/register').send(body);
const login = (email: string, password: string) =>
  t.http.post('/auth/login').send({ email, password });

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());
beforeEach(() => resetDb(t.db));

it('cadastra sempre como aluno e não devolve o hash', async () => {
  const res = await register({ ...ana, role: 'LIBRARIAN' });
  expect(res.status).toBe(201);
  expect(res.body).toEqual({ id: expect.any(String), name: 'Ana', email: 'ana@x.com', role: 'STUDENT' });
  const [row] = await t.db.select().from(users).where(eq(users.email, 'ana@x.com'));
  expect(row.passwordHash).toMatch(/^\$argon2/);
});

it('e-mail repetido com outra caixa dá 409', async () => {
  await register(ana);
  const res = await register({ ...ana, email: 'Ana@X.com' });
  expect(res.status).toBe(409);
  expect(res.body.code).toBe('EMAIL_TAKEN');
});

it('senha curta dá 400', async () => {
  const res = await register({ ...ana, password: '1234567' });
  expect(res.status).toBe(400);
  expect(res.body.code).toBe('VALIDATION');
});

it('JSON malformado dá 400', async () => {
  const res = await t.http.post('/auth/login').set('content-type', 'application/json').send('{');
  expect(res.status).toBe(400);
});

it('senha errada e e-mail inexistente respondem igual', async () => {
  await register(ana);
  const wrong = await login('ana@x.com', 'outra-senha');
  const unknown = await login('ninguem@x.com', 'outra-senha');
  expect(wrong.status).toBe(401);
  expect(wrong.body.code).toBe('INVALID_CREDENTIALS');
  expect(unknown.body).toEqual(wrong.body);
});

it('login devolve um token que abre o /me', async () => {
  await register(ana);
  const { body } = await login('ANA@x.com', ana.password);
  const me = await t.http.get('/me').set(bearer(body.accessToken));
  expect(me.status).toBe(200);
  expect(me.body).toMatchObject({ email: 'ana@x.com', role: 'STUDENT' });
  expect(me.body.passwordHash).toBeUndefined();
});

it('/me sem token ou com token inválido dá 401', async () => {
  expect((await t.http.get('/me')).status).toBe(401);
  expect((await t.http.get('/me').set(bearer('lixo'))).status).toBe(401);
});
