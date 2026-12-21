import { count } from 'drizzle-orm';
import { eq } from 'drizzle-orm';
import { books, demoState, users } from '../src/db/schema';
import { DemoService } from '../src/demo/demo.service';
import { SweepService } from '../src/jobs/sweep.service';
import { bearer, createBook, createTestApp, loginAs, resetDb, TestApp } from './helpers';

const booksCount = async (t: TestApp) => (await t.db.select({ n: count() }).from(books))[0].n;
const newAccount = { name: 'Ana', email: 'ana@x.com', password: 'senha-segura' };

describe('com DEMO_MODE desligado', () => {
  let t: TestApp;
  beforeAll(async () => (t = await createTestApp()));
  afterAll(() => t.app.close());
  beforeEach(() => resetDb(t.db));

  it('as rotas de demonstração não existem', async () => {
    expect((await t.http.post('/demo/runs')).status).toBe(404);
    expect((await t.http.get('/demo/outbox')).status).toBe(404);
    expect((await t.http.get('/demo/accounts')).status).toBe(404);
  });

  it('a varredura nunca apaga dados', async () => {
    await createBook(t, 1);
    await t.app.get(SweepService).run();
    t.clock.set('2026-12-20T15:00:00Z');
    await t.app.get(SweepService).run();
    expect(await booksCount(t)).toBe(1);
  });

  it('o 11º login do mesmo IP em um minuto dá 429', async () => {
    const attempt = () =>
      t.http.post('/auth/login').send({ email: 'x@x.com', password: 'errada-123' });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body.code).toBe('RATE_LIMITED');
  });

  it('só a origem configurada recebe o cabeçalho de CORS', async () => {
    const from = (origin: string) => t.http.get('/health').set('origin', origin);
    expect((await from('http://localhost:3000')).headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect((await from('https://outro.site')).headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('com DEMO_MODE ligado', () => {
  let t: TestApp;
  beforeAll(async () => {
    await resetDbBeforeBoot();
    t = await createTestApp({ DEMO_MODE: 'true' });
  });
  afterAll(() => t.app.close());

  async function resetDbBeforeBoot() {
    const plain = await createTestApp();
    await resetDb(plain.db);
    await plain.app.close();
  }

  const simulate = async () => {
    const { body } = await t.http.post('/demo/runs');
    const res = await Promise.all(
      body.tokens.map((token: string) =>
        t.http.post(`/books/${body.bookId}/reservations`).set(bearer(token)),
      ),
    );
    return { bookId: body.bookId as string, res };
  };

  it('já sobe com os dados de demonstração e as contas públicas funcionam', async () => {
    const { body } = await t.http.get('/demo/accounts');
    const librarian = body.accounts.find((a: { role: string }) => a.role === 'LIBRARIAN');
    const login = await t.http
      .post('/auth/login')
      .send({ email: librarian.email, password: body.password });
    expect(login.status).toBe(200);
    expect(await booksCount(t)).toBeGreaterThan(0);
  });

  it('a disputa não aparece para quem entra na demonstração', async () => {
    const demo = (await t.http.get('/demo/accounts')).body;
    const signIn = async (role: string) => {
      const { email } = demo.accounts.find((a: { role: string }) => a.role === role);
      const login = await t.http.post('/auth/login').send({ email, password: demo.password });
      return bearer(login.body.accessToken);
    };
    const student = await signIn('STUDENT');
    const librarian = await signIn('LIBRARIAN');
    const total = (await t.http.get('/books').set(student)).body.total;

    await simulate();

    expect((await t.http.get('/books').set(student)).body.total).toBe(total);
    expect((await t.http.get('/me/reservations').set(student)).body).toEqual([]);
    expect((await t.http.get('/reservations').set(librarian)).body.items).toEqual([]);
  });

  it('os tokens da disputa não pedem livros do acervo', async () => {
    const [iracema] = await t.db.select().from(books).where(eq(books.title, 'Iracema'));
    const { body } = await t.http.post('/demo/runs');
    const res = await t.http.post(`/books/${iracema.id}/reservations`).set(bearer(body.tokens[0]));
    expect(res.status).toBe(403);
  });

  it('não aceita cadastro', async () => {
    const res = await t.http.post('/auth/register').send(newAccount);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REGISTRATION_DISABLED');
  });

  it('cada simulação usa um livro novo: 1 pronta e 9 na fila, sem 429', async () => {
    const first = await simulate();
    const second = await simulate();
    expect(first.bookId).not.toBe(second.bookId);
    for (const { res } of [first, second]) {
      expect(res.map((r) => r.status)).toEqual(Array(10).fill(201));
      expect(res.filter((r) => r.body.status === 'ready')).toHaveLength(1);
      expect(res.filter((r) => r.body.status === 'waiting')).toHaveLength(9);
    }
  });

  it('a caixa de saída mostra só contas de demonstração', async () => {
    await loginAs(t, 'STUDENT');
    await t.db.execute(
      `insert into outbox (dedupe_key, recipient, subject, body) values ('x', 'visitante@exemplo.com', 's', 'b')`,
    );
    await simulate();
    const { body } = await t.http.get('/demo/outbox');
    expect(body.length).toBeGreaterThan(0);
    for (const message of body) expect(message.to).toMatch(/@demo\.tombo\.local$/);
  });

  it('restaura os dados depois de 1 h, mantendo os ids das contas', async () => {
    const ids = async () => (await t.db.select({ id: users.id }).from(users)).map((u) => u.id).sort();
    const { password, accounts: publicAccounts } = (await t.http.get('/demo/accounts')).body;
    const login = await t.http.post('/auth/login').send({ email: publicAccounts[1].email, password });
    await simulate();
    const before = await booksCount(t);
    const accounts = await ids();
    t.clock.set('2026-12-16T15:59:00Z');
    await t.app.get(SweepService).run();
    expect(await booksCount(t)).toBe(before);
    t.clock.set('2026-12-16T16:00:00Z');
    await t.app.get(SweepService).run();
    expect(await booksCount(t)).toBeLessThan(before);
    expect(accounts).toEqual(expect.arrayContaining(await ids()));
    expect(await ids()).toHaveLength(21);
    const refresh = await t.http.post('/auth/refresh').send({ refreshToken: login.body.refreshToken });
    expect(refresh.status).toBe(401);
  });

  // fica por último: deixa o banco com uma conta real
  it('não apaga um banco que tem contas reais', async () => {
    await t.db.delete(demoState);
    await t.db.insert(users).values({ name: 'Real', email: 'real@escola.br', passwordHash: 'x' });
    await expect(t.app.get(DemoService).resetIfStale()).rejects.toThrow('DEMO_MODE');
    expect(await t.db.select().from(users).where(eq(users.email, 'real@escola.br'))).toHaveLength(1);
  });
});
