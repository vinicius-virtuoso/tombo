import type { Metadata } from 'next';
import { Gochi_Hand, Lexend } from 'next/font/google';
import Link from 'next/link';
import { Menu } from '@/components/Menu';
import { REPO_URL, tags, version } from '@/lib/content';
import './globals.css';

const hand = Gochi_Hand({ subsets: ['latin'], weight: '400', variable: '--font-gochi', display: 'swap' });
const sans = Lexend({ subsets: ['latin'], variable: '--font-lexend', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://docs.tombo.viniciusvirtuoso.com'),
  title: { default: 'Tombo | Documentação da API', template: '%s | Tombo' },
  description: 'API de empréstimo de livros com fila de reserva. Execute as rotas e veja a disputa pelo último exemplar.',
};

const link = 'block px-2 py-2.5 text-sm font-semibold underline-offset-4 hover:underline lg:py-1';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${hand.variable} ${sans.variable}`}>
      <body>
        <a href="#conteudo" className="sr-only bg-mark px-3 py-2 text-sm focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-10">
          Pular para o conteúdo
        </a>
        <div className="mx-auto max-w-6xl px-4 py-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
          <header className="relative mb-8 lg:sticky lg:top-6 lg:self-start">
            <Link href="/" className="font-hand text-4xl">
              tombo
            </Link>
            <p className="text-xs text-muted">API v{version}</p>
            <Menu>
                <li><Link className={link} href="/">Visão geral</Link></li>
                <li><Link className={link} href="/demo">Simulação</Link></li>
                {tags.map((tag) => (
                  <li key={tag.slug}><Link className={link} href={`/api/${tag.slug}`}>{tag.name}</Link></li>
                ))}
                <li><a className={link} href={REPO_URL}>Código no GitHub</a></li>
                <li><a className={link} href="https://viniciusvirtuoso.com">Feito por Vinicius Virtuoso</a></li>
            </Menu>
          </header>
          <main id="conteudo" className="min-w-0 space-y-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
