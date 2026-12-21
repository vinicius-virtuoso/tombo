import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { reserve } from '@/app/actions';
import { ActionForm } from '@/components/ActionForm';
import { Failure } from '@/components/Notice';
import { api } from '@/lib/session';
import type { Book, MyLoan, MyReservation } from '@/lib/types';

export const metadata: Metadata = { title: 'Livro' };

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [book, reservations, loans] = await Promise.all([
    api<Book>(`/books/${encodeURIComponent(id)}`),
    api<MyReservation[]>('/me/reservations'),
    api<MyLoan[]>('/me/loans'),
  ]);
  if (!book.ok) {
    if (book.status === 404 || book.status === 400) notFound();
    return <Failure message={book.message} />;
  }
  const active = reservations.ok
    ? reservations.data.find((r) => r.bookId === id && (r.status === 'ready' || r.status === 'waiting'))
    : undefined;
  const borrowed = loans.ok && loans.data.some((l) => l.bookId === id && !l.returnedAt);
  const { title, author, synopsis, availableCopies, queueSize } = book.data;

  return (
    <article className="note space-y-4">
      <h1 className="title">{title}</h1>
      <p className="font-semibold">{author}</p>
      {synopsis && <p>{synopsis}</p>}
      <p>
        {availableCopies > 0 ? `Na estante: ${availableCopies}.` : 'Nenhum exemplar na estante.'}
        {queueSize > 0 && ` Na fila: ${queueSize}.`}
      </p>
      {active || borrowed ? (
        <p className="font-semibold">
          {borrowed
            ? 'Este livro está com você.'
            : active?.status === 'ready' ? 'Já está separado para você.' : `Você está na fila, posição ${active?.position}.`}{' '}
          <Link href="/aluno/meus-livros" className="underline">Ver meus livros</Link>
        </p>
      ) : (
        <ActionForm action={reserve} label={availableCopies > 0 ? 'Pedir este livro' : 'Entrar na fila'} hidden={{ id }} />
      )}
    </article>
  );
}
