import { afterEach, expect, it, vi } from 'vitest';
import { callApi, runSimulation } from './api';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => vi.unstubAllGlobals());

it('monta caminho, query, corpo e token', async () => {
  const fetch = vi.fn().mockResolvedValue(json(200, { ok: true }));
  vi.stubGlobal('fetch', fetch);
  const res = await callApi(
    { method: 'PATCH', path: '/books/{id}' },
    { path: { id: 'a b' }, query: { limit: '5', offset: '' }, body: '{"x":1}' },
    'tk',
  );
  expect(res).toMatchObject({ status: 200, body: { ok: true } });
  expect(fetch).toHaveBeenCalledWith('http://localhost:3333/books/a%20b?limit=5', {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: 'Bearer tk' },
    body: '{"x":1}',
  });
});

it('erro de rede vira mensagem, não exceção', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  const res = await callApi({ method: 'GET', path: '/health' }, {});
  expect(res.status).toBe(0);
  expect(res.body).toMatchObject({ message: expect.stringContaining('API') });
});

it('a simulação dispara os 10 pedidos sem esperar um pelo outro', async () => {
  let pending = 0;
  let peak = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/demo/runs')) {
        return json(201, { bookId: 'b', tokens: Array.from({ length: 10 }, (_, i) => `t${i}`) });
      }
      peak = Math.max(peak, ++pending);
      await new Promise((done) => setTimeout(done, 5));
      pending--;
      return json(201, { status: 'waiting', position: 1 });
    }),
  );
  const result = await runSimulation();
  expect(peak).toBe(10);
  expect(result).toHaveLength(10);
  expect(result[0]).toEqual({ student: 1, status: 'waiting', position: 1 });
});

it('a simulação informa o erro da API', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(429, { message: 'Muitas requisições.' })));
  await expect(runSimulation()).rejects.toThrow('Muitas requisições.');
});
