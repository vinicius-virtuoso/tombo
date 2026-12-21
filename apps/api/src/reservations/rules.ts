import { eq, or, and, isNull, gt } from 'drizzle-orm';
import { Tx } from '../db/db';
import { loans } from '../db/schema';

const day = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Data de negócio (YYYY-MM-DD) em São Paulo. */
export const today = (now: Date) => day.format(now);

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dueDate(loanedAt: Date, days: number) {
  const due = addDays(today(loanedAt), days);
  const weekday = new Date(`${due}T00:00:00Z`).getUTCDay();
  return weekday === 6 ? addDays(due, 2) : weekday === 0 ? addDays(due, 1) : due;
}

const BLOCK_DAYS_AFTER_LATE_RETURN = 2;
// um empréstimo devolvido há mais de uma semana não bloqueia mais ninguém
const RECENT_MS = 7 * 24 * 60 * 60 * 1000;

export async function isBlocked(tx: Tx, userId: string, now: Date) {
  const rows = await tx
    .select({ dueOn: loans.dueOn, returnedAt: loans.returnedAt })
    .from(loans)
    .where(
      and(
        eq(loans.userId, userId),
        or(isNull(loans.returnedAt), gt(loans.returnedAt, new Date(now.getTime() - RECENT_MS))),
      ),
    );
  const current = today(now);
  return rows.some(({ dueOn, returnedAt }) => {
    if (!returnedAt) return current > dueOn;
    const returned = today(returnedAt);
    return returned > dueOn && current < addDays(returned, BLOCK_DAYS_AFTER_LATE_RETURN);
  });
}
