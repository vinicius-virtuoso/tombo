import type { Metadata } from 'next';
import { giveBack, pickup } from '@/app/actions';
import { ActionForm } from '@/components/ActionForm';
import { DueDate } from '@/components/DueDate';
import { Aviso, Empty, Failure } from '@/components/Notice';
import { formatDeadline } from '@/lib/dates';
import { api } from '@/lib/session';
import type { LoanList, ReadyList } from '@/lib/types';

export const metadata: Metadata = { title: 'Balcão' };

export default async function Desk({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const { aviso } = await searchParams;
  const [ready, loans] = await Promise.all([
    api<ReadyList>('/reservations?limit=100'),
    api<LoanList>('/loans?open=true&limit=100'),
  ]);
  if (!ready.ok) return <Failure message={ready.message} />;
  if (!loans.ok) return <Failure message={loans.message} />;
  // quem vence primeiro aparece primeiro: os atrasados ficam no topo
  const open = [...loans.data.items].sort((a, b) => a.dueOn.localeCompare(b.dueOn));

  return (
    <>
      <h1 className="title">Balcão</h1>
      <Aviso code={aviso} />
      <section className="space-y-3" aria-labelledby="retirar">
        <h2 id="retirar" className="font-semibold">Para retirar ({ready.data.items.length})</h2>
        {!ready.data.items.length && <Empty>Nenhum livro esperando retirada.</Empty>}
        {ready.data.items.map((r) => (
          <div key={r.id} className="note flex flex-wrap items-center justify-between gap-3">
            <p>
              <span className="block font-semibold">{r.title}</span>
              {r.userName}, tombo {r.copyCode}, até {formatDeadline(r.expiresAt!)}
            </p>
            <ActionForm action={pickup} label="Entregar" hidden={{ id: r.id }} />
          </div>
        ))}
      </section>
      <section className="space-y-3" aria-labelledby="devolver">
        <h2 id="devolver" className="font-semibold">Emprestados ({open.length})</h2>
        {!open.length && <Empty>Nenhum livro emprestado.</Empty>}
        {open.map((l) => (
          <div key={l.id} className="note space-y-3">
            <p>
              <span className="block font-semibold">{l.title}</span>
              {l.userName}, tombo {l.copyCode}, vence <DueDate on={l.dueOn} />
            </p>
            <ActionForm action={giveBack} label="Receber" hidden={{ id: l.id }}
              className="flex flex-wrap items-center gap-4"
              confirmWhen={{ field: 'damaged', message: `O exemplar ${l.copyCode} de "${l.title}" sai de circulação. Confirmar?` }}
            >
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="damaged" className="size-6 accent-ink" />
                Voltou danificado ou foi perdido (sai de circulação)
              </label>
            </ActionForm>
          </div>
        ))}
      </section>
    </>
  );
}
