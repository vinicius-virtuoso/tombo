import Link from 'next/link';
import { signOutAction } from '@/app/actions';

export function Shell({ name, links, children }: { name: string; links: [string, string][]; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-3 py-4">
        <Link href={links[0][0]} className="font-hand text-4xl">tombo</Link>
        <nav aria-label="Principal">
          <ul className="flex flex-wrap items-center gap-4">
            {links.map(([href, label]) => (
              <li key={href}><Link href={href} className="font-semibold underline-offset-4 hover:underline">{label}</Link></li>
            ))}
            <li>
              <form action={signOutAction}><button className="btn btn-small">Sair</button></form>
            </li>
          </ul>
        </nav>
      </header>
      <p className="mb-4 text-sm">{name}</p>
      <main id="conteudo" className="space-y-8">{children}</main>
    </div>
  );
}
