import { createTestApp, TestApp } from './helpers';

let t: TestApp;
beforeAll(async () => (t = await createTestApp()));
afterAll(() => t.app.close());

it('responde o health', async () => {
  const res = await t.http.get('/health');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok' });
});

it('rota inexistente usa o formato de erro', async () => {
  const res = await t.http.get('/nao-existe');
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
});
