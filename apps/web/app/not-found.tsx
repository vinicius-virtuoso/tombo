import Link from 'next/link';

export default function NotFound() {
  return (
    <main id="conteudo" className="mx-auto max-w-md space-y-4 px-4 py-16">
      <h1 className="title">Essa página não está na estante</h1>
      <Link href="/" className="btn btn-primary">Voltar ao início</Link>
    </main>
  );
}
