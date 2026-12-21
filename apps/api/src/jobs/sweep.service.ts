import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, isNull, lt, lte, sql } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Env, ENV } from '../common/env';
import { withBookLock } from '../db/book-lock';
import { Db, DB } from '../db/db';
import { DemoService } from '../demo/demo.service';
import { books, copies, loans, outbox, reservations, sessions, users } from '../db/schema';
import { Mailer } from '../mail/mailer';
import { fillAvailableCopies } from '../reservations/queue';
import { today } from '../reservations/rules';

const MAX_ATTEMPTS = 5;

/** Cada passo é idempotente: rodar duas vezes, ou atrasado, não duplica nada. */
@Injectable()
export class SweepService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
    private readonly mailer: Mailer,
    private readonly demo: DemoService,
  ) {}

  async run() {
    await this.demo.resetIfStale();
    await this.expireReservations();
    await this.promoteWaiting();
    await this.queueOverdueNotices();
    await this.drainOutbox();
    await this.db.delete(sessions).where(lte(sessions.expiresAt, this.clock.now()));
  }

  private timing() {
    return { now: this.clock.now(), holdHours: this.env.RESERVATION_HOLD_HOURS };
  }

  private async expireReservations() {
    const expired = await this.db
      .selectDistinct({ bookId: reservations.bookId })
      .from(reservations)
      .where(and(eq(reservations.status, 'ready'), lte(reservations.expiresAt, this.clock.now())));

    for (const { bookId } of expired) {
      await withBookLock(this.db, bookId, async (tx) => {
        const timing = this.timing();
        const rows = await tx
          .update(reservations)
          .set({ status: 'expired' })
          .where(
            and(
              eq(reservations.bookId, bookId),
              eq(reservations.status, 'ready'),
              lte(reservations.expiresAt, timing.now),
            ),
          )
          .returning({ copyId: reservations.copyId });
        for (const { copyId } of rows) {
          await tx.update(copies).set({ state: 'available' }).where(eq(copies.id, copyId!));
        }
        await fillAvailableCopies(tx, bookId, timing);
      });
    }
  }

  /** Exemplar parado com gente esperando: acontece quando um bloqueio termina. */
  private async promoteWaiting() {
    const stuck = await this.db
      .selectDistinct({ bookId: reservations.bookId })
      .from(reservations)
      .innerJoin(
        copies,
        and(eq(copies.bookId, reservations.bookId), eq(copies.state, 'available')),
      )
      .where(eq(reservations.status, 'waiting'));

    for (const { bookId } of stuck) {
      await withBookLock(this.db, bookId, (tx) => fillAvailableCopies(tx, bookId, this.timing()));
    }
  }

  private async queueOverdueNotices() {
    const now = this.clock.now();
    const late = await this.db
      .select({
        loanId: loans.id,
        dueOn: loans.dueOn,
        email: users.email,
        name: users.name,
        title: books.title,
      })
      .from(loans)
      .innerJoin(users, eq(users.id, loans.userId))
      .innerJoin(copies, eq(copies.id, loans.copyId))
      .innerJoin(books, eq(books.id, copies.bookId))
      .where(and(isNull(loans.returnedAt), lt(loans.dueOn, today(now))));
    if (!late.length) return;

    await this.db
      .insert(outbox)
      .values(
        late.map((l) => ({
          dedupeKey: `overdue:${l.loanId}`,
          recipient: l.email,
          subject: `Devolução atrasada: ${l.title}`,
          body: `Olá, ${l.name}. O prazo de "${l.title}" era ${l.dueOn.split('-').reverse().join('/')}. Devolva no balcão; novos pedidos ficam suspensos até lá.`,
          createdAt: now,
        })),
      )
      .onConflictDoNothing();
  }

  /**
   * Uma transação por mensagem, com SKIP LOCKED. Entrega "pelo menos uma vez": se o
   * processo cair entre enviar e gravar, a mensagem sai de novo.
   */
  private async drainOutbox() {
    const pending = and(isNull(outbox.sentAt), lt(outbox.attempts, MAX_ATTEMPTS));
    const batch = await this.db
      .select({ id: outbox.id })
      .from(outbox)
      .where(pending)
      .orderBy(asc(outbox.createdAt))
      .limit(20);

    for (const { id } of batch) {
      await this.db.transaction(async (tx) => {
        const [message] = await tx
          .select()
          .from(outbox)
          .where(and(eq(outbox.id, id), pending))
          .for('update', { skipLocked: true });
        if (!message) return;
        try {
          await this.mailer.send({ to: message.recipient, subject: message.subject, text: message.body });
          await tx.update(outbox).set({ sentAt: this.clock.now() }).where(eq(outbox.id, id));
        } catch (error) {
          await tx
            .update(outbox)
            .set({
              attempts: sql`${outbox.attempts} + 1`,
              lastError: error instanceof Error ? error.message : String(error),
            })
            .where(eq(outbox.id, id));
        }
      });
    }
  }
}
