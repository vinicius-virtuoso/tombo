'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="conteudo" className="mx-auto max-w-md space-y-4 px-4 py-16">
      <h1 className="title">A biblioteca não respondeu</h1>
      <p>Ela pode estar acordando ou recebendo pedidos demais. Espere um minuto e tente de novo.</p>
      <button className="btn btn-primary" onClick={reset}>Tentar de novo</button>
    </main>
  );
}
