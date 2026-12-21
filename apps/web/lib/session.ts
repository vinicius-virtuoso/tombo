import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { ACCESS, ACCESS_OPTIONS, clientIp, REFRESH, REFRESH_OPTIONS, Tokens } from './cookies';
import { request } from './http';
import type { Role, User } from './types';

/** Chamada à API em nome de quem está logado. Só no servidor. */
export async function api<T>(path: string, o: { method?: string; body?: unknown; token?: string } = {}) {
  const token = o.token ?? (await cookies()).get(ACCESS)?.value;
  return request<T>(path, { ...o, token, clientIp: clientIp(await headers()) });
}

export const getUser = cache(async () => {
  const res = await api<User>('/me');
  if (res.ok) return res.data;
  if (res.status === 401) return null;
  throw new Error(res.message);
});

export const home = (role: Role) => (role === 'LIBRARIAN' ? '/biblioteca' : '/aluno');

export async function requireRole(role: Role) {
  const user = await getUser();
  if (!user) redirect('/entrar');
  if (user.role !== role) redirect(home(user.role));
  return user;
}

/** Só em Server Actions. Devolve o erro da API, ou redireciona para a área do papel. */
export async function signIn(email: string, password: string) {
  const res = await api<Tokens>('/auth/login', { method: 'POST', body: { email, password } });
  if (!res.ok) return res.message;
  const me = await api<User>('/me', { token: res.data.accessToken });
  if (!me.ok) return me.message;
  const jar = await cookies();
  jar.set(ACCESS, res.data.accessToken, ACCESS_OPTIONS);
  jar.set(REFRESH, res.data.refreshToken, REFRESH_OPTIONS);
  redirect(home(me.data.role));
}

export async function signOut() {
  const jar = await cookies();
  const refreshToken = jar.get(REFRESH)?.value;
  if (refreshToken) await api('/auth/logout', { method: 'POST', body: { refreshToken } });
  jar.delete(ACCESS);
  jar.delete(REFRESH);
  redirect('/');
}
