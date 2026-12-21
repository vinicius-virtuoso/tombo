import { Shell } from '@/components/Shell';
import { requireRole } from '@/lib/session';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole('STUDENT');
  return (
    <Shell name={user.name} links={[['/aluno', 'Catálogo'], ['/aluno/meus-livros', 'Meus livros']]}>
      {children}
    </Shell>
  );
}
