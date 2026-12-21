import type { Metadata } from 'next';
import { createBook } from '@/app/actions';
import { ActionForm } from '@/components/ActionForm';
import { BookFields } from '@/components/BookFields';
import { Books } from '@/components/Books';
import { Aviso } from '@/components/Notice';
import { Search } from '@/components/Search';

export const metadata: Metadata = { title: 'Acervo' };

export default async function Collection({ searchParams }: { searchParams: Promise<{ q?: string; aviso?: string }> }) {
  const { q, aviso } = await searchParams;
  return (
    <>
      <h1 className="title">Acervo</h1>
      <Aviso code={aviso} />
      <details className="note">
        <summary className="cursor-pointer font-semibold">Cadastrar livro</summary>
        <ActionForm action={createBook} label="Cadastrar" className="mt-4 space-y-3">
          <BookFields />
        </ActionForm>
      </details>
      <Search action="/biblioteca/acervo" q={q} />
      <Books q={q} base="/biblioteca/acervo" />
    </>
  );
}
