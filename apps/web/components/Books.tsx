import Link from 'next/link';
import { Empty, Failure } from '@/components/Notice';
import { api } from '@/lib/session';
import type { BookList } from '@/lib/types';

/** Catálogo do aluno e acervo da biblioteca. */
export async function Books({ q, base }: { q?: string; base: string }) {
  const res = await api<BookList>(`/books?limit=100&q=${encodeURIComponent(q ?? '')}`);
  if (!res.ok) return <Failure message={res.message} />;
  const { items, total } = res.data;
  if (!items.length) return <Empty>Nenhum livro encontrado. Tente outra palavra.</Empty>;
  return (
    <>
      <ul className="space-y-3">
        {items.map((book) => (
          <li key={book.id}>
            <Link href={`${base}/${book.id}`} className="note flex flex-wrap items-center justify-between gap-2 hover:bg-mark">
              <span>
                <span className="block font-semibold">{book.title}</span>
                <span className="text-sm">{book.author}</span>
              </span>
              <span className="text-sm font-semibold">
                {book.availableCopies > 0
                  ? `${book.availableCopies} na estante`
                  : book.queueSize > 0 ? `${book.queueSize} na fila` : 'nenhum na estante'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {total > items.length && <p className="text-sm">Mostrando {items.length} de {total}. Busque para achar os outros.</p>}
    </>
  );
}
