import Link from 'next/link';

const FLOW = `pedir ─┬─ há exemplar livre ─→ reserva pronta (48 h) ─→ retirada ─→ empréstimo ─→ devolução
       └─ não há ───────────→ fila ─→ chega a vez ─→ reserva pronta
reserva não retirada no prazo ─→ expira ─→ passa ao próximo`;

const RULES = [
  'O prazo do empréstimo é de 3 dias; se cair no fim de semana, vai para segunda.',
  'Com atraso em aberto o aluno não pede; depois de devolver atrasado, espera 2 dias.',
  'Um aluno tem no máximo uma reserva ou empréstimo por livro.',
  'Quem está bloqueado é pulado na fila, mas não perde o lugar.',
];

export default function Home() {
  return (
    <>
      <section className="space-y-4">
        <h1 className="font-mono text-3xl font-bold">Empréstimo de livros com fila de reserva</h1>
        <p className="max-w-2xl text-muted">
          Cada exemplar tem o próprio número de tombo. Quando dois pedidos disputam o último, a API
          bloqueia o livro numa transação: um leva, o outro entra na fila.
        </p>
        <p><Link href="/demo" className="btn inline-block">Simular a disputa</Link></p>
      </section>
      <section className="card space-y-3" aria-labelledby="fluxo">
        <h2 id="fluxo" className="font-mono text-lg font-bold">Fluxo</h2>
        <pre className="code" tabIndex={0}>{FLOW}</pre>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {RULES.map((rule) => <li key={rule}>{rule}</li>)}
        </ul>
      </section>
      <section className="card space-y-3" aria-labelledby="convencoes">
        <h2 id="convencoes" className="font-mono text-lg font-bold">Convenções</h2>
        <p className="text-sm">
          Rotas protegidas usam <code className="font-mono text-accent">Authorization: Bearer &lt;token&gt;</code>,
          obtido em <code className="font-mono">POST /auth/login</code> e válido por 1 hora. Todo erro tem o mesmo formato:
        </p>
        <pre className="code" tabIndex={0}>{'{ "code": "ALREADY_ACTIVE", "message": "Você já tem uma reserva ou empréstimo deste livro." }'}</pre>
      </section>
    </>
  );
}
