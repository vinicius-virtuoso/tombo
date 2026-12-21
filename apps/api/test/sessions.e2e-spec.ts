import { eq } from 'drizzle-orm';
import { sessions, users } from '../src/db/schema';
import { SweepService } from '../src/jobs/sweep.service';
import { bearer, createTestApp, resetDb, TestApp } from './helpers';

let t: TestApp;
const account = { name: 'Ana', email: 'ana@x.com', password: 'senha-segura' };
const refresh = (refreshToken: string) => t.http.post('/auth/refresh').send({ refreshToken });

async function login() {
  await t.http.post('/auth/register').send(account);
  const res = await t.http.post('/auth/login').send(account);
  return res.body as { accessToken: string; refreshToken: string };
}

beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());
beforeEach(async () => {
  await resetDb(t.db);
  t.clock.set('2026-12-16T15:00:00Z');
});

it('o refresh devolve um par novo, sem guardar o token em claro', async () => {
  const first = await login();
  const res = await refresh(first.refreshToken);
  expect(res.status).toBe(200);
  expect(res.body.refreshToken).not.toBe(first.refreshToken);
  expect((await t.http.get('/me').set(bearer(res.body.accessToken))).status).toBe(200);
  const stored = (await t.db.select().from(sessions)).map((s) => s.tokenHash);
  expect(stored).not.toContain(first.refreshToken);
});

it('o token trocado vale por 30 segundos e depois não', async () => {
  const { refreshToken } = await login();
  await refresh(refreshToken);
  t.clock.set('2026-12-16T15:00:30Z');
  expect((await refresh(refreshToken)).status).toBe(200);
  t.clock.set('2026-12-16T15:00:31Z');
  const late = await refresh(refreshToken);
  expect(late.status).toBe(401);
  expect(late.body.code).toBe('SESSION_EXPIRED');
});

it('duas renovações simultâneas funcionam', async () => {
  const { refreshToken } = await login();
  const res = await Promise.all([refresh(refreshToken), refresh(refreshToken)]);
  expect(res.map((r) => r.status)).toEqual([200, 200]);
});

it('expira em 7 dias', async () => {
  const { refreshToken } = await login();
  t.clock.set('2026-12-23T15:00:00Z');
  expect((await refresh(refreshToken)).status).toBe(401);
});

it('sair encerra também os tokens já trocados', async () => {
  const first = await login();
  const second = (await refresh(first.refreshToken)).body;
  const out = await t.http.post('/auth/logout').send({ refreshToken: second.refreshToken });
  expect(out.status).toBe(204);
  expect((await refresh(second.refreshToken)).status).toBe(401);
  expect((await refresh(first.refreshToken)).status).toBe(401);
});

it('o papel do novo token vem do banco', async () => {
  const { refreshToken } = await login();
  await t.db.update(users).set({ role: 'LIBRARIAN' }).where(eq(users.email, account.email));
  const { body } = await refresh(refreshToken);
  const me = await t.http.get('/loans').set(bearer(body.accessToken));
  expect(me.status).toBe(200);
});

it('a varredura apaga sessões vencidas', async () => {
  await login();
  t.clock.set('2026-12-23T15:00:01Z');
  await t.app.get(SweepService).run();
  expect(await t.db.select().from(sessions)).toHaveLength(0);
});
