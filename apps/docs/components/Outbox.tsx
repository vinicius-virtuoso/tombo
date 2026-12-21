'use client';

import { useState } from 'react';
import { callApi, errorMessage } from '@/lib/api';

type Message = { to: string; subject: string; body: string; createdAt: string };

export function Outbox() {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setFailure('');
    const res = await callApi({ method: 'GET', path: '/demo/outbox' }, {});
    if (res.status === 200) setMessages(res.body as Message[]);
    else setFailure(errorMessage(res));
    setBusy(false);
  }

  return (
    <section className="card space-y-4" aria-labelledby="caixa">
      <h2 id="caixa" className="font-mono text-lg font-bold">Caixa de saída</h2>
      <p className="text-sm text-muted">
        Na demonstração nenhum e-mail é enviado. Os avisos que sairiam aparecem aqui.
      </p>
      <button type="button" className="btn-ghost" onClick={load} disabled={busy}>
        {busy ? 'Carregando…' : 'Atualizar'}
      </button>
      <div role="status">
        {failure && <p className="text-sm text-danger">{failure}</p>}
        {messages && (
          <p className="font-mono text-sm text-muted">
            {messages.length ? `${messages.length} mensagens` : 'Nenhuma mensagem ainda.'}
          </p>
        )}
      </div>
      <ul className="space-y-2">
        {messages?.map((m, i) => (
          <li key={i} className="rounded-lg border border-line p-3 text-sm">
            <p className="font-semibold">{m.subject}</p>
            <p className="break-all font-mono text-xs text-muted">
              para {m.to} · {new Date(m.createdAt).toLocaleString('pt-BR')}
            </p>
            <p className="mt-1">{m.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
