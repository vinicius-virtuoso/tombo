'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { SimulationRow } from '@/components/Simulation';
import { api, signIn, signOut } from '@/lib/session';

export type State = { message?: string };

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim();
const id = (form: FormData, name = 'id') => encodeURIComponent(text(form, name));

/** Sucesso volta para a página com um aviso; erro fica no formulário. */
async function act(path: string, method: string, body: unknown, back: string, aviso: string): Promise<State> {
  const res = await api(path, { method, body });
  if (!res.ok) {
    if (res.status === 401) redirect('/entrar');
    return { message: res.message };
  }
  revalidatePath(back);
  redirect(`${back}?aviso=${aviso}`);
}

export async function signInAction(_: State, form: FormData): Promise<State> {
  return { message: await signIn(text(form, 'email'), String(form.get('password') ?? '')) };
}

export async function demoSignInAction(_: State, form: FormData): Promise<State> {
  const res = await api<{ password: string; accounts: { email: string; role: string }[] }>('/demo/accounts');
  if (!res.ok) return { message: res.message };
  // sorteia entre as contas do papel: visitantes não dividem as mesmas reservas nem o mesmo limite
  const matches = res.data.accounts.filter((a) => a.role === text(form, 'role'));
  const account = matches[Math.floor(Math.random() * matches.length)];
  if (!account) return { message: 'Conta de demonstração indisponível.' };
  return { message: await signIn(account.email, res.data.password) };
}

export async function signOutAction() {
  await signOut();
}

export async function reserve(_: State, form: FormData) {
  return act(`/books/${id(form)}/reservations`, 'POST', undefined, '/aluno/meus-livros', 'pedido');
}

export async function cancelReservation(_: State, form: FormData) {
  return act(`/reservations/${id(form)}`, 'DELETE', undefined, '/aluno/meus-livros', 'cancelado');
}

export async function pickup(_: State, form: FormData) {
  return act(`/reservations/${id(form)}/pickup`, 'POST', undefined, '/biblioteca', 'entregue');
}

export async function giveBack(_: State, form: FormData) {
  const condition = form.get('damaged') ? 'unavailable' : 'ok';
  return act(`/loans/${id(form)}/return`, 'POST', { condition }, '/biblioteca', 'devolvido');
}

const bookFields = (form: FormData) => ({
  title: text(form, 'title'),
  author: text(form, 'author'),
  synopsis: text(form, 'synopsis') || undefined,
});

export async function createBook(_: State, form: FormData) {
  return act('/books', 'POST', bookFields(form), '/biblioteca/acervo', 'salvo');
}

export async function updateBook(_: State, form: FormData) {
  return act(`/books/${id(form)}`, 'PATCH', bookFields(form), `/biblioteca/acervo/${id(form)}`, 'salvo');
}

export async function addCopy(_: State, form: FormData) {
  return act(`/books/${id(form)}/copies`, 'POST', { code: text(form, 'code') }, `/biblioteca/acervo/${id(form)}`, 'exemplar');
}

export async function setCopyState(_: State, form: FormData) {
  return act(`/copies/${id(form)}`, 'PATCH', { state: text(form, 'state') }, `/biblioteca/acervo/${id(form, 'bookId')}`, 'exemplar');
}

export async function runDemo(): Promise<{ rows?: SimulationRow[]; message?: string }> {
  const run = await api<{ bookId: string; tokens: string[] }>('/demo/runs', { method: 'POST' });
  if (!run.ok) {
    return { message: run.status === 404 ? 'A disputa ao vivo só roda na demonstração.' : run.message };
  }
  const results = await Promise.all(
    run.data.tokens.map((token) =>
      api<Omit<SimulationRow, 'student'>>(`/books/${run.data.bookId}/reservations`, { method: 'POST', token }),
    ),
  );
  const failed = results.find((r) => !r.ok);
  if (failed && !failed.ok) return { message: failed.message };
  return {
    rows: results.flatMap((r, i) =>
      r.ok ? [{ student: i + 1, status: r.data.status, position: r.data.position }] : [],
    ),
  };
}
