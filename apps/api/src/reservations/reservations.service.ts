import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Env, ENV } from '../common/env';
import { AppError } from '../common/errors';
import { withBookLock } from '../db/book-lock';
import { Db, DB, Tx } from '../db/db';
import { books, copies, loans, reservations, users } from '../db/schema';
import { DEMO_RIVALS } from '../demo/demo-data';
import { fillAvailableCopies, queuePosition } from './queue';
import { isBlocked } from './rules';

const notFound = () => new AppError(404, 'NOT_FOUND', 'Reserva não encontrada.');

@Injectable()
export class ReservationsService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  private timing() {
    return { now: this.clock.now(), holdHours: this.env.RESERVATION_HOLD_HOURS };
  }

  request(userId: string, bookId: string) {
    return withBookLock(this.db, bookId, async (tx, book) => {
      // os tokens da disputa são públicos: não podem tocar no acervo de verdade
      if (!book.simulation && DEMO_RIVALS.some((rival) => rival.id === userId)) {
        throw new AppError(403, 'FORBIDDEN', 'Esta conta só participa da simulação.');
      }
      const timing = this.timing();
      if (await this.hasActive(tx, userId, bookId)) {
        throw new AppError(409, 'ALREADY_ACTIVE', 'Você já tem uma reserva ou empréstimo deste livro.');
      }
      if (await isBlocked(tx, userId, timing.now)) {
        throw new AppError(403, 'BLOCKED', 'Há um atraso que impede novos pedidos.');
      }
      // entra no fim da fila e a própria fila decide: quem esperava antes passa na frente
      const [{ id }] = await tx
        .insert(reservations)
        .values({ userId, bookId, status: 'waiting', createdAt: timing.now })
        .returning({ id: reservations.id });
      await fillAvailableCopies(tx, bookId, timing);

      const [created] = await tx.select().from(reservations).where(eq(reservations.id, id));
      const position =
        created.status === 'waiting' ? await queuePosition(tx, bookId, created.seq) : null;
      return { id, status: created.status, position, expiresAt: created.expiresAt };
    });
  }

  private async hasActive(tx: Tx, userId: string, bookId: string) {
    const [reservation] = await tx
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.userId, userId),
          eq(reservations.bookId, bookId),
          inArray(reservations.status, ['waiting', 'ready']),
        ),
      );
    if (reservation) return true;
    const [loan] = await tx
      .select({ id: loans.id })
      .from(loans)
      .innerJoin(copies, eq(copies.id, loans.copyId))
      .where(and(eq(loans.userId, userId), eq(copies.bookId, bookId), isNull(loans.returnedAt)));
    return Boolean(loan);
  }

  async cancel(userId: string, id: string) {
    const [found] = await this.db
      .select({ bookId: reservations.bookId })
      .from(reservations)
      .where(and(eq(reservations.id, id), eq(reservations.userId, userId)));
    if (!found) throw notFound();

    await withBookLock(this.db, found.bookId, async (tx) => {
      const [current] = await tx.select().from(reservations).where(eq(reservations.id, id));
      if (current.status !== 'waiting' && current.status !== 'ready') {
        throw new AppError(409, 'INVALID_STATE', 'Esta reserva não está mais ativa.');
      }
      await tx.update(reservations).set({ status: 'cancelled' }).where(eq(reservations.id, id));
      if (current.status === 'ready') {
        await tx.update(copies).set({ state: 'available' }).where(eq(copies.id, current.copyId!));
        await fillAvailableCopies(tx, found.bookId, this.timing());
      }
    });
  }

  mine(userId: string) {
    return this.db
      .select({
        id: reservations.id,
        bookId: reservations.bookId,
        title: books.title,
        status: reservations.status,
        position: sql<number | null>`case when reservations.status = 'waiting' then (
          select count(*)::int + 1 from reservations q
          where q.book_id = reservations.book_id and q.status = 'waiting' and q.seq < reservations.seq
        ) end`,
        createdAt: reservations.createdAt,
        expiresAt: reservations.expiresAt,
      })
      .from(reservations)
      .innerJoin(books, eq(books.id, reservations.bookId))
      .where(eq(reservations.userId, userId))
      .orderBy(desc(reservations.seq))
      .limit(100);
  }

  async ready({ limit, offset }: { limit: number; offset: number }) {
    const items = await this.db
      .select({
        id: reservations.id,
        title: books.title,
        userName: users.name,
        copyCode: copies.code,
        expiresAt: reservations.expiresAt,
      })
      .from(reservations)
      .innerJoin(books, eq(books.id, reservations.bookId))
      .innerJoin(users, eq(users.id, reservations.userId))
      .innerJoin(copies, eq(copies.id, reservations.copyId))
      .where(and(eq(reservations.status, 'ready'), eq(books.simulation, false)))
      .orderBy(asc(reservations.expiresAt))
      .limit(limit)
      .offset(offset);
    return { items };
  }
}
