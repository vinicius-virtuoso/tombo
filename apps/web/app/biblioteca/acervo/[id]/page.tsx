import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { addCopy, setCopyState, updateBook } from '@/app/actions';
import { ActionForm } from '@/components/ActionForm';
import { BookFields } from '@/components/BookFields';
import { Aviso, Empty, Failure } from '@/components/Notice';
import { api } from '@/lib/session';
import type { Book } from '@/lib/types';

export const metadata: Metadata = { title: 'Editar livro' };

const STATES: Record<string, string> = {
  available: 'na estante',
  reserved: 'separado',
  loaned: 'emprestado',
  unavailable: 'fora de circulação',
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ aviso?: string }> };

export default async function EditBook({ params, searchParams }: Props) {
  const [{ id }, { aviso }] = await Promise.all([params, searchParams]);
  const res = await api<Book>(`/books/${encodeURIComponent(id)}`);
  if (!res.ok) {
    if (res.status === 404 || res.status === 400) notFound();
    return <Failure message={res.message} />;
  }
  const book = res.data;

  return (
    <>
      <h1 className="title">{book.title}</h1>
      <Aviso code={aviso} />
      <section className="space-y-3" aria-labelledby="exemplares">
        <h2 id="exemplares" className="font-semibold">Exemplares</h2>
        {!book.copies.length && <Empty>Nenhum exemplar. Adicione o primeiro abaixo.</Empty>}
        {book.copies.map((copy) => (
          <div key={copy.id} className="note flex flex-wrap items-center justify-between gap-3">
            <span><span className="font-semibold">Tombo {copy.code}</span>: {STATES[copy.state]}</span>
            {(copy.state === 'available' || copy.state === 'unavailable') && (
              <ActionForm
                action={setCopyState}
                variant="secondary"
                label={copy.state === 'available' ? 'Tirar de circulação' : 'Voltar à estante'}
                hidden={{ id: copy.id, bookId: id, state: copy.state === 'available' ? 'unavailable' : 'available' }}
              />
            )}
          </div>
        ))}
        <ActionForm action={addCopy} label="Adicionar exemplar" hidden={{ id }} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className="block">Número de tombo</span>
            <input className="field" name="code" maxLength={40} required />
          </label>
        </ActionForm>
      </section>
      <section className="note space-y-3" aria-labelledby="dados">
        <h2 id="dados" className="font-semibold">Dados do livro</h2>
        <ActionForm action={updateBook} label="Salvar" hidden={{ id }}>
          <BookFields book={book} />
        </ActionForm>
      </section>
    </>
  );
}
