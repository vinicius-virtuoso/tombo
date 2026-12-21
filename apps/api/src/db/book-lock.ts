import { eq } from 'drizzle-orm';
import { AppError } from '../common/errors';
import { Db, Tx } from './db';
import { books } from './schema';

/**
 * Toda mudança na fila ou no estado de um exemplar passa por aqui: bloquear a linha do
 * livro faz as operações do mesmo livro rodarem uma de cada vez.
 */
export function withBookLock<T>(db: Db, bookId: string, fn: (tx: Tx, book: { simulation: boolean }) => Promise<T>) {
  return db.transaction(async (tx) => {
    const [book] = await tx.select({ simulation: books.simulation }).from(books).where(eq(books.id, bookId)).for('update');
    if (!book) throw new AppError(404, 'NOT_FOUND', 'Livro não encontrado.');
    return fn(tx, book);
  });
}
