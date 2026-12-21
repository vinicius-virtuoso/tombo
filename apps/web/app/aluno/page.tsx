import type { Metadata } from 'next';
import { Books } from '@/components/Books';
import { Search } from '@/components/Search';

export const metadata: Metadata = { title: 'Catálogo' };

export default async function Catalog({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <>
      <h1 className="title">Catálogo</h1>
      <Search action="/aluno" q={q} />
      <Books q={q} base="/aluno/livros" />
    </>
  );
}
