import { afterEach, expect, it, vi } from 'vitest';
import { request } from './http';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('envia token, corpo e o IP do visitante assinado pelo segredo', async () => {
  vi.stubEnv('PROXY_SECRET', 'segredo');
  const fetch = vi.fn().mockResolvedValue(json(200, { ok: 1 }));
  vi.stubGlobal('fetch', fetch);
  const res = await request('/books', { method: 'POST', body: { a: 1 }, token: 'tk', clientIp: '1.2.3.4' });
  expect(res).toEqual({ ok: true, data: { ok: 1 } });
  expect(fetch).toHaveBeenCalledWith('http://localhost:3333/books', {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer tk',
      'x-proxy-secret': 'segredo',
      'x-client-ip': '1.2.3.4',
    },
    body: '{"a":1}',
  });
});

it('devolve code e message do erro da API', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(409, { code: 'X', message: 'Ocupado.' })));
  expect(await request('/x')).toEqual({ ok: false, status: 409, code: 'X', message: 'Ocupado.' });
});

it('API fora do ar vira API_OFFLINE', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
  expect(await request('/x')).toMatchObject({ ok: false, status: 0, code: 'API_OFFLINE' });
});

it('resposta 204 não tem corpo', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  expect(await request('/x')).toEqual({ ok: true, data: null });
});
