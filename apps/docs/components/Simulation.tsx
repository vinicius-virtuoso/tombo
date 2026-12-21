'use client';

import { useState } from 'react';
import { runSimulation, SimulationRow } from '@/lib/api';

export function Simulation() {
  const [rows, setRows] = useState<SimulationRow[]>([]);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setFailure('');
    setRows([]);
    try {
      setRows(await runSimulation());
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  const ready = rows.filter((r) => r.status === 'ready').length;

  return (
    <section className="card space-y-4" aria-labelledby="simulacao">
      <h2 id="simulacao" className="font-hand text-3xl">10 alunos, 1 exemplar</h2>
      <p className="text-sm text-muted">
        O botão cria um livro com um único exemplar e dispara 10 pedidos reais ao mesmo tempo.
      </p>
      <button type="button" className="btn" onClick={run} disabled={busy}>
        {busy ? 'Disputando…' : 'Simular a disputa'}
      </button>
      <div role="status" className="space-y-2">
        {failure && <p className="text-sm text-danger">{failure}</p>}
        {rows.length > 0 && (
          <p className="text-sm font-semibold">
            {ready} reserva pronta, {rows.length - ready} na fila.
          </p>
        )}
      </div>
      {rows.length > 0 && (
        <ol className="grid gap-2 text-sm sm:grid-cols-2">
          {rows.map((r) => (
            <li key={r.student} className={`flex justify-between rounded-md border-2 border-fg px-3 py-1.5 ${r.status === 'ready' ? 'bg-mark' : ''}`}>
              <span>aluno {r.student}</span>
              <span className={r.status === 'ready' ? 'font-bold' : 'text-muted'}>
                {r.status === 'ready' ? 'reservado' : `fila, posição ${r.position}`}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
