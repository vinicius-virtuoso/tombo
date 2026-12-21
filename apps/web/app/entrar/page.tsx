import type { Metadata } from 'next';
import Link from 'next/link';
import { demoSignInAction, signInAction } from '@/app/actions';
import { ActionForm } from '@/components/ActionForm';
import { api } from '@/lib/session';

export const metadata: Metadata = { title: 'Entrar' };

export default async function SignIn() {
  const demo = (await api('/demo/accounts')).ok;
  return (
    <main id="conteudo" className="mx-auto max-w-md space-y-6 px-4 py-10">
      <Link href="/" className="font-hand text-4xl">tombo</Link>
      <h1 className="title">Entrar</h1>
      {demo && (
        <section className="note space-y-3" aria-labelledby="demo">
          <h2 id="demo" className="font-semibold">Demonstração: entre sem senha</h2>
          <div className="flex flex-wrap gap-3">
            <ActionForm action={demoSignInAction} label="Entrar como aluno" hidden={{ role: 'STUDENT' }} />
            <ActionForm action={demoSignInAction} label="Entrar como bibliotecária" hidden={{ role: 'LIBRARIAN' }} variant="secondary" />
          </div>
        </section>
      )}
      <ActionForm action={signInAction} label="Entrar" className="note space-y-3">
        <label className="block space-y-1">
          <span>E-mail</span>
          <input className="field" type="email" name="email" autoComplete="username" required />
        </label>
        <label className="block space-y-1">
          <span>Senha</span>
          <input className="field" type="password" name="password" autoComplete="current-password" required />
        </label>
      </ActionForm>
    </main>
  );
}
