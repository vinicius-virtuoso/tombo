import { and, asc, count, eq, lt } from 'drizzle-orm';
import { Tx } from '../db/db';
import { books, copies, outbox, reservations, users } from '../db/schema';
import { isBlocked } from './rules';

export type Timing = { now: Date; holdHours: number };

/**
 * Entrega cada exemplar livre do livro ao primeiro da fila que não esteja bloqueado.
 * Só chame dentro de `withBookLock`.
 */
export async function fillAvailableCopies(tx: Tx, bookId: string, { now, holdHours }: Timing) {
  const free = await tx
    .select({ id: copies.id })
    .from(copies)
    .where(and(eq(copies.bookId, bookId), eq(copies.state, 'available')))
    .orderBy(asc(copies.code));
  if (!free.length) return;

  const queue = await tx
    .select({
      id: reservations.id,
      userId: reservations.userId,
      email: users.email,
      name: users.name,
      title: books.title,
    })
    .from(reservations)
    .innerJoin(users, eq(users.id, reservations.userId))
    .innerJoin(books, eq(books.id, reservations.bookId))
    .where(and(eq(reservations.bookId, bookId), eq(reservations.status, 'waiting')))
    .orderBy(asc(reservations.seq));

  const expiresAt = new Date(now.getTime() + holdHours * 60 * 60 * 1000);
  for (const next of queue) {
    if (!free.length) break;
    if (await isBlocked(tx, next.userId, now)) continue;
    const copy = free.shift()!;
    await tx.update(copies).set({ state: 'reserved' }).where(eq(copies.id, copy.id));
    await tx
      .update(reservations)
      .set({ status: 'ready', copyId: copy.id, readyAt: now, expiresAt })
      .where(eq(reservations.id, next.id));
    const deadline = expiresAt.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    await tx
      .insert(outbox)
      .values({
        dedupeKey: `ready:${next.id}`,
        recipient: next.email,
        subject: `Seu livro está reservado: ${next.title}`,
        body: `Olá, ${next.name}. "${next.title}" está separado para você. Retire no balcão até ${deadline}.`,
        createdAt: now,
      })
      .onConflictDoNothing();
  }
}

/** Posição na fila (1 = próximo). */
export async function queuePosition(tx: Tx, bookId: string, seq: number) {
  const [{ ahead }] = await tx
    .select({ ahead: count() })
    .from(reservations)
    .where(
      and(
        eq(reservations.bookId, bookId),
        eq(reservations.status, 'waiting'),
        lt(reservations.seq, seq),
      ),
    );
  return ahead + 1;
}
