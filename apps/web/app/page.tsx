import Link from 'next/link';
import { Simulation } from '@/components/Simulation';

const DOCS = process.env.NEXT_PUBLIC_DOCS_URL ?? 'https://docs.tombo.viniciusvirtuoso.com';
const REPO = 'https://github.com/vinicius-virtuoso/tombo';

const STEPS = [
  ['O aluno pede', 'Pelo celular, ele vê o que está na estante e pede. Se não houver exemplar, entra na fila.'],
  ['A biblioteca entrega', 'O livro fica separado por 48 horas. No balcão, um toque confirma a retirada.'],
  ['O prazo aparece', 'São 3 dias, e nunca vence no fim de semana. Quem atrasa recebe um aviso e não pede outro.'],
  ['A vez passa', 'Devolveu? O exemplar já fica separado para o primeiro da fila.'],
];

const GAINS = [
  ['Ninguém anota à mão', 'Quem está com cada exemplar fica registrado, com o histórico.'],
  ['A fila é justa', 'Vale a ordem de chegada, mesmo quando muitos pedem juntos.'],
  ['Menos cobrança no corredor', 'O aviso de atraso sai sozinho, uma vez.'],
];

export default function Landing() {
  return (
    <div className="mx-auto max-w-5xl px-4">
      <header className="flex items-center justify-between py-5">
        <span className="font-hand text-4xl">tombo</span>
        <Link href="/entrar" className="btn btn-small">Entrar</Link>
      </header>
      <main id="conteudo" className="space-y-24 py-10">
        <section className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-6">
            <h1 className="font-hand text-6xl leading-none sm:text-7xl">A biblioteca saiu do caderno</h1>
            <p className="max-w-md text-lg leading-8">
              Quem pegou, quem espera e quando volta. A escola para de anotar à mão e o aluno acompanha pelo celular.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/entrar" className="btn btn-primary">Testar a demonstração</Link>
              <a href="#como" className="btn">Ver como funciona</a>
            </div>
          </div>
          <div className="note rotate-1 p-8 font-hand text-3xl leading-[1.7]" role="img" aria-label="Anotação: Dom Casmurro com a Ana, do 8º B, volta em 21 de dezembro; depois é do Bruno">
            Dom Casmurro<br />com a Ana, 8º B<br />volta em{' '}
            <span className="relative inline-block px-3">
              21/12
              <svg className="circle circle-draw text-red" viewBox="0 0 120 50" preserveAspectRatio="none">
                <path d="M62 4C20 2 3 14 6 27s30 21 62 19 50-12 47-25S84 3 44 8" />
              </svg>
            </span>
            <br />depois é do Bruno
          </div>
        </section>

        <section id="como" className="space-y-6" aria-labelledby="como-titulo">
          <h2 id="como-titulo" className="title">Como funciona</h2>
          <ol className="grid gap-4 sm:grid-cols-2">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="note">
                <h3 className="font-semibold"><span className="mr-2 font-hand text-2xl">{i + 1}.</span>{title}</h3>
                <p className="mt-1">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4" aria-labelledby="disputa">
          <h2 id="disputa" className="title">E quando todo mundo quer o mesmo livro?</h2>
          <p className="max-w-xl">Rode agora. Não é animação: são dez pedidos reais disputando um exemplar na demonstração.</p>
          <Simulation />
        </section>

        <section className="space-y-4" aria-labelledby="ganha">
          <h2 id="ganha" className="title">O que a escola ganha</h2>
          <dl className="space-y-3">
            {GAINS.map(([term, text]) => (
              <div key={term}>
                <dt className="inline bg-mark px-1 font-semibold">{term}.</dt> <dd className="inline">{text}</dd>
              </div>
            ))}
          </dl>
          <Link href="/entrar" className="btn btn-primary">Testar a demonstração</Link>
        </section>
      </main>
      <footer className="border-t-2 border-ink py-8 text-sm">
        O Tombo é um projeto de portfólio. <a className="underline" href={REPO}>Código</a> ·{' '}
        <a className="underline" href={DOCS}>Documentação da API</a> ·{' '}
        <a className="underline" href="https://viniciusvirtuoso.com">Feito por Vinicius Virtuoso</a>
      </footer>
    </div>
  );
}
