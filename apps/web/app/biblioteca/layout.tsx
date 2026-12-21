import { Shell } from '@/components/Shell';
import { requireRole } from '@/lib/session';

export default async function LibraryLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('LIBRARIAN');
  return (
    <Shell name={user.name} links={[['/biblioteca', 'Balcão'], ['/biblioteca/acervo', 'Acervo']]}>
      {children}
    </Shell>
  );
}
