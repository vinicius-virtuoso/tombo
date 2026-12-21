import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Env, ENV } from '../common/env';
import { AppError } from '../common/errors';
import { withBookLock } from '../db/book-lock';
import { Db, DB } from '../db/db';
import { books, copies, loans, reservations, users } from '../db/schema';
import { fillAvailableCopies } from '../reservations/queue';
import { dueDate, isBlocked } from '../reservations/rules';
import { ListLoansDto } from './loans.dto';

const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);

const summary = {
  id: loans.id,
  bookId: books.id,
  title: books.title,
  copyCode: copies.code,
  loanedAt: loans.loanedAt,
  dueOn: loans.dueOn,
  returnedAt: loans.returnedAt,
};

@Injectable()
export class LoansService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  async pickup(reservationId: string) {
    const [found] = await this.db
      .select({ bookId: reservations.bookId })
      .from(reservations)
      .where(eq(reservations.id, reservationId));
    if (!found) throw notFound('Reserva não encontrada.');

    return withBookLock(this.db, found.bookId, async (tx) => {
      const now = this.clock.now();
      const [r] = await tx.select().from(reservations).where(eq(reservations.id, reservationId));
      if (r.status !== 'ready' || r.expiresAt! <= now) {
        throw new AppError(409, 'INVALID_STATE', 'Esta reserva não está pronta para retirada.');
      }
      if (await isBlocked(tx, r.userId, now)) {
        throw new AppError(403, 'BLOCKED', 'O aluno tem um atraso que impede a retirada.');
      }
      await tx.update(reservations).set({ status: 'picked_up' }).where(eq(reservations.id, r.id));
      await tx.update(copies).set({ state: 'loaned' }).where(eq(copies.id, r.copyId!));
      const [loan] = await tx
        .insert(loans)
        .values({
          reservationId: r.id,
          userId: r.userId,
          copyId: r.copyId!,
          loanedAt: now,
          dueOn: dueDate(now, this.env.LOAN_DAYS),
        })
        .returning({ id: loans.id, dueOn: loans.dueOn });
      return loan;
    });
  }

  async giveBack(loanId: string, condition: 'ok' | 'unavailable') {
    const [found] = await this.db
      .select({ bookId: copies.bookId, copyId: copies.id })
      .from(loans)
      .innerJoin(copies, eq(copies.id, loans.copyId))
      .where(eq(loans.id, loanId));
    if (!found) throw notFound('Empréstimo não encontrado.');

    return withBookLock(this.db, found.bookId, async (tx) => {
      const now = this.clock.now();
      const [returned] = await tx
        .update(loans)
        .set({ returnedAt: now })
        .where(and(eq(loans.id, loanId), isNull(loans.returnedAt)))
        .returning({ id: loans.id, returnedAt: loans.returnedAt });
      if (!returned) throw new AppError(409, 'INVALID_STATE', 'Este empréstimo já foi devolvido.');
      await tx
        .update(copies)
        .set({ state: condition === 'ok' ? 'available' : 'unavailable' })
        .where(eq(copies.id, found.copyId));
      await fillAvailableCopies(tx, found.bookId, {
        now,
        holdHours: this.env.RESERVATION_HOLD_HOURS,
      });
      return returned;
    });
  }

  private base() {
    return this.db
      .select({ ...summary, userName: users.name })
      .from(loans)
      .innerJoin(copies, eq(copies.id, loans.copyId))
      .innerJoin(books, eq(books.id, copies.bookId))
      .innerJoin(users, eq(users.id, loans.userId));
  }

  mine(userId: string) {
    return this.base().where(eq(loans.userId, userId)).orderBy(desc(loans.loanedAt)).limit(100);
  }

  async list({ open, limit, offset }: ListLoansDto) {
    const filter =
      open === undefined ? undefined : open === 'true' ? isNull(loans.returnedAt) : isNotNull(loans.returnedAt);
    const items = await this.base()
      .where(filter)
      .orderBy(desc(loans.loanedAt))
      .limit(limit)
      .offset(offset);
    return { items };
  }
}
