import type { Metadata } from 'next';
import Link from 'next/link';
import { cancelReservation } from '@/app/actions';
import { ActionForm } from '@/components/ActionForm';
import { DueDate } from '@/components/DueDate';
import { Aviso, Empty, Failure } from '@/components/Notice';
import { formatDeadline, formatInstant } from '@/lib/dates';
import { api } from '@/lib/session';
import type { MyLoan, MyReservation } from '@/lib/types';

export const metadata: Metadata = { title: 'Meus livros' };

export default async function MyBooks({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const [reservations, loans] = await Promise.all([
    api<MyReservation[]>('/me/reservations'),
    api<MyLoan[]>('/me/loans'),
  ]);
  if (!reservations.ok) return <Failure message={reservations.message} />;
  if (!loans.ok) return <Failure message={loans.message} />;
  const active = reservations.data.filter((r) => r.status === 'ready' || r.status === 'waiting');
  const open = loans.data.filter((l) => !l.returnedAt);
  const returned = loans.data.filter((l) => l.returnedAt);

  return (
    <>
      <h1 className="title">Meus livros</h1>
      <Aviso code={aviso} />
      {!active.length && !open.length && (
        <Empty>Você não tem livros nem pedidos. <Link href="/aluno" className="font-semibold underline">Escolha um no catálogo</Link>.</Empty>
      )}
      {active.length > 0 && (
        <section className="space-y-3" aria-labelledby="pedidos">
          <h2 id="pedidos" className="font-semibold">Pedidos</h2>
          {active.map((r) => (
            <div key={r.id} className="note flex flex-wrap items-center justify-between gap-3">
              <p>
                <span className="block font-semibold">{r.title}</span>
                {r.status === 'ready'
                  ? <span className="bg-mark">Separado para você. Retire no balcão até {formatDeadline(r.expiresAt!)}.</span>
                  : <>Na fila, posição {r.position}.</>}
              </p>
              <ActionForm action={cancelReservation} label="Cancelar" variant="secondary" hidden={{ id: r.id }} />
            </div>
          ))}
        </section>
      )}
      {open.length > 0 && (
        <section className="space-y-3" aria-labelledby="comigo">
          <h2 id="comigo" className="font-semibold">Comigo</h2>
          {open.map((l) => (
            <div key={l.id} className="note flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold">{l.title}</span>
              <span>Devolver até <DueDate on={l.dueOn} /></span>
            </div>
          ))}
        </section>
      )}
      {returned.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold">Já devolvi ({returned.length})</summary>
          <ul className="mt-2 space-y-1">
            {returned.map((l) => <li key={l.id}>{l.title}, em {formatInstant(l.returnedAt!)}</li>)}
          </ul>
        </details>
      )}
    </>
  );
}
