import { createTestApp, resetDb, TestApp } from './helpers';

const PROXY_SECRET = 'segredo-do-proxy-com-32-caracteres!!';
let t: TestApp;
const login = (headers: Record<string, string>) =>
  t.http.post('/auth/login').set(headers).send({ email: 'x@x.com', password: 'errada-123' });
const from = (ip: string, secret = PROXY_SECRET) => ({
  'x-proxy-secret': secret,
  'x-client-ip': ip,
});

beforeAll(async () => {
  t = await createTestApp({ PROXY_SECRET });
  await resetDb(t.db);
});
afterAll(() => t.app.close());

it('limita pelo IP do visitante repassado por um proxy com o segredo', async () => {
  for (let i = 0; i < 10; i++) expect((await login(from('1.1.1.1'))).status).toBe(401);
  expect((await login(from('1.1.1.1'))).status).toBe(429);
  expect((await login(from('2.2.2.2'))).status).toBe(401);
});

it('sem o segredo certo o cabeçalho de IP é ignorado', async () => {
  const attempts = [];
  for (let i = 0; i < 11; i++) attempts.push((await login(from(`9.9.9.${i}`, 'errado'))).status);
  expect(attempts.at(-1)).toBe(429);
});
