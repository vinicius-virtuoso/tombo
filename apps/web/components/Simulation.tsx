'use client';

import { useState, useTransition } from 'react';
import { runDemo } from '@/app/actions';

export type SimulationRow = { student: number; status: string; position: number | null };

/** A disputa de verdade: 10 pedidos ao mesmo tempo para o único exemplar. */
export function Simulation() {
  const [result, setResult] = useState<Awaited<ReturnType<typeof runDemo>>>({});
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      try {
        setResult(await runDemo());
      } catch {
        setResult({ message: 'Não deu para rodar agora. Tente de novo.' });
      }
    });

  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-primary" onClick={run} disabled={pending}>
        {pending ? 'Pedindo…' : '10 alunos pedem ao mesmo tempo'}
      </button>
      <p role="status" className="font-semibold empty:hidden">
        {result.message ?? (result.rows && 'Um levou o livro. Os outros nove ficaram na fila, em ordem.')}
      </p>
      {result.rows && (
        <ol className="grid gap-2 sm:grid-cols-2">
          {result.rows.map((r) => (
            <li key={r.student} className={`flex justify-between rounded-md border-2 border-ink px-3 py-2 ${r.status === 'ready' ? 'bg-mark font-semibold' : 'bg-white'}`}>
              <span>Aluno {r.student}</span>
              <span>{r.status === 'ready' ? 'livro separado' : `${r.position}º na fila`}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
