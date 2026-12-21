import { sql } from 'drizzle-orm';
import {
  bigint, boolean, date, index, integer, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid, varchar,
} from 'drizzle-orm/pg-core';

export const role = pgEnum('role', ['STUDENT', 'LIBRARIAN']);
export const copyState = pgEnum('copy_state', ['available', 'reserved', 'loaned', 'unavailable']);
export const reservationStatus = pgEnum('reservation_status', [
  'waiting', 'ready', 'picked_up', 'expired', 'cancelled',
]);

const id = () => uuid().primaryKey().defaultRandom();
const instant = () => timestamp({ withTimezone: true });
const createdAt = () => instant().notNull().defaultNow();

export const users = pgTable('users', {
  id: id(),
  name: varchar({ length: 80 }).notNull(),
  email: varchar({ length: 170 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: role().notNull().default('STUDENT'),
  createdAt: createdAt().notNull(),
});

export const books = pgTable('books', {
  id: id(),
  title: varchar({ length: 180 }).notNull(),
  author: varchar({ length: 120 }).notNull(),
  synopsis: text(),
  language: varchar({ length: 10 }).notNull().default('pt-BR'),
  pages: integer(),
  releaseDate: date('release_date'),
  // criado pela simulação da demonstração: fica fora das listagens
  simulation: boolean().notNull().default(false),
  createdAt: createdAt(),
});

export const copies = pgTable(
  'copies',
  {
    id: id(),
    bookId: uuid('book_id').notNull().references(() => books.id),
    code: varchar({ length: 40 }).notNull().unique(),
    state: copyState().notNull().default('available'),
  },
  (t) => [index('copies_book_state').on(t.bookId, t.state)],
);

export const reservations = pgTable(
  'reservations',
  {
    id: id(),
    seq: bigint({ mode: 'number' }).notNull().generatedAlwaysAsIdentity(),
    userId: uuid('user_id').notNull().references(() => users.id),
    bookId: uuid('book_id').notNull().references(() => books.id),
    copyId: uuid('copy_id').references(() => copies.id),
    status: reservationStatus().notNull(),
    createdAt: createdAt(),
    readyAt: timestamp('ready_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('one_active_reservation')
      .on(t.userId, t.bookId)
      .where(sql`${t.status} in ('waiting', 'ready')`),
    uniqueIndex('one_ready_per_copy').on(t.copyId).where(sql`${t.status} = 'ready'`),
    index('reservations_queue').on(t.bookId, t.status, t.seq),
  ],
);

export const loans = pgTable(
  'loans',
  {
    id: id(),
    reservationId: uuid('reservation_id').notNull().unique().references(() => reservations.id),
    userId: uuid('user_id').notNull().references(() => users.id),
    copyId: uuid('copy_id').notNull().references(() => copies.id),
    loanedAt: timestamp('loaned_at', { withTimezone: true }).notNull(),
    dueOn: date('due_on').notNull(),
    returnedAt: timestamp('returned_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('one_open_loan_per_copy').on(t.copyId).where(sql`${t.returnedAt} is null`),
    index('loans_user').on(t.userId),
  ],
);

export const outbox = pgTable('outbox', {
  id: id(),
  dedupeKey: text('dedupe_key').notNull().unique(),
  recipient: varchar({ length: 170 }).notNull(),
  subject: text().notNull(),
  body: text().notNull(),
  createdAt: createdAt(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  attempts: integer().notNull().default(0),
  lastError: text('last_error'),
});

export const demoState = pgTable('demo_state', {
  id: integer().primaryKey().default(1),
  lastResetAt: timestamp('last_reset_at', { withTimezone: true }).notNull(),
});

export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    familyId: uuid('family_id').notNull(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    replacedAt: timestamp('replaced_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [index('sessions_family').on(t.familyId)],
);
