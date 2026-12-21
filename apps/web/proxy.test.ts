import { NextRequest } from 'next/server';
import { afterEach, expect, it, vi } from 'vitest';
import { proxy } from './proxy';

const run = (cookie: string) =>
  proxy(new NextRequest('http://localhost:3001/aluno', { headers: { cookie } }));
const api = (status: number, body: unknown) => {
  const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

it('com acesso válido não chama a API', async () => {
  const fetch = api(200, {});
  await run('tombo_access=a; tombo_refresh=r');
  expect(fetch).not.toHaveBeenCalled();
});

it('sem acesso, renova e grava os dois cookies', async () => {
  api(200, { accessToken: 'novo', refreshToken: 'r2' });
  const res = await run('tombo_refresh=r1');
  expect(res.cookies.get('tombo_access')).toMatchObject({ value: 'novo', httpOnly: true, sameSite: 'lax' });
  expect(res.cookies.get('tombo_refresh')?.value).toBe('r2');
});

it('sessão encerrada apaga os cookies', async () => {
  api(401, { code: 'SESSION_EXPIRED', message: 'x' });
  const res = await run('tombo_refresh=r1');
  expect(res.cookies.get('tombo_refresh')?.value).toBe('');
});

it('API dormindo não desloga ninguém', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  const res = await run('tombo_refresh=r1');
  expect(res.cookies.get('tombo_refresh')).toBeUndefined();
});
