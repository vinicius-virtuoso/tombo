import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Link from 'next/link';
import { REPO_URL, tags, version } from '@/lib/content';
import './globals.css';

const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Tombo | Documentação da API', template: '%s | Tombo' },
  description: 'API de empréstimo de livros com fila de reserva. Execute as rotas e veja a disputa pelo último exemplar.',
};

const link = 'block rounded px-2 py-1 font-mono text-sm text-muted hover:bg-surface-2 hover:text-fg';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${mono.variable} ${sans.variable}`}>
      <body>
        <a href="#conteudo" className="sr-only rounded bg-accent px-3 py-2 font-mono text-sm text-accent-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-10">
          Pular para o conteúdo
        </a>
        <div className="mx-auto max-w-6xl px-4 py-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
          <header className="mb-8 lg:sticky lg:top-6 lg:self-start">
            <Link href="/" className="font-mono text-xl font-bold">
              tombo<span className="text-accent">_</span>
            </Link>
            <p className="font-mono text-xs text-muted">API v{version}</p>
            <nav aria-label="Seções" className="mt-4">
              <ul className="flex flex-wrap gap-1 lg:flex-col">
                <li><Link className={link} href="/">Visão geral</Link></li>
                <li><Link className={link} href="/demo">Simulação</Link></li>
                {tags.map((tag) => (
                  <li key={tag.slug}><Link className={link} href={`/api/${tag.slug}`}>{tag.name}</Link></li>
                ))}
                <li><a className={link} href={REPO_URL}>Código no GitHub</a></li>
              </ul>
            </nav>
          </header>
          <main id="conteudo" className="min-w-0 space-y-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
