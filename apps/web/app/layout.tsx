import type { Metadata } from 'next';
import { Gochi_Hand, Lexend } from 'next/font/google';
import './globals.css';

const hand = Gochi_Hand({ subsets: ['latin'], weight: '400', variable: '--font-gochi', display: 'swap' });
const sans = Lexend({ subsets: ['latin'], variable: '--font-lexend', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://tombo.viniciusvirtuoso.com'),
  title: { default: 'Tombo | A biblioteca da escola saiu do caderno', template: '%s | Tombo' },
  description: 'Empréstimos, fila de espera e prazos da biblioteca escolar em um só lugar.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${hand.variable} ${sans.variable}`}>
      <body>
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-10 focus:bg-mark focus:px-3 focus:py-2">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
