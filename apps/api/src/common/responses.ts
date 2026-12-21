import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const id = z.uuid();
const instant = z.iso.datetime();
const date = z.iso.date();
const role = z.enum(['STUDENT', 'LIBRARIAN']);
const copyState = z.enum(['available', 'reserved', 'loaned', 'unavailable']);
const status = z.enum(['waiting', 'ready', 'picked_up', 'expired', 'cancelled']);

const copy = z.object({ id, code: z.string(), state: copyState });
const book = z.object({
  id,
  title: z.string(),
  author: z.string(),
  synopsis: z.string().nullable(),
  language: z.string(),
  pages: z.number().int().nullable(),
  releaseDate: date.nullable(),
  createdAt: instant,
  availableCopies: z.number().int(),
  queueSize: z.number().int(),
});
const loan = z.object({
  id,
  bookId: id,
  title: z.string(),
  copyCode: z.string(),
  loanedAt: instant,
  dueOn: date,
  returnedAt: instant.nullable(),
  userName: z.string(),
});

export class ErrorDto extends createZodDto(z.object({ code: z.string(), message: z.string() })) {}
export class HealthDto extends createZodDto(z.object({ status: z.literal('ok') })) {}
export class UserDto extends createZodDto(
  z.object({ id, name: z.string(), email: z.email(), role }),
) {}
export class TokenDto extends createZodDto(z.object({ accessToken: z.string(), refreshToken: z.string() })) {}
export class BookListDto extends createZodDto(
  z.object({ items: z.array(book), total: z.number().int() }),
) {}
export class BookDetailDto extends createZodDto(book.extend({ copies: z.array(copy) })) {}
export class CopyDto extends createZodDto(copy.extend({ bookId: id })) {}
export class ReservationCreatedDto extends createZodDto(
  z.object({ id, status, position: z.number().int().nullable(), expiresAt: instant.nullable() }),
) {}
export class MyReservationDto extends createZodDto(
  z.object({
    id,
    bookId: id,
    title: z.string(),
    status,
    position: z.number().int().nullable(),
    createdAt: instant,
    expiresAt: instant.nullable(),
  }),
) {}
export class ReadyListDto extends createZodDto(
  z.object({
    items: z.array(
      z.object({
        id,
        title: z.string(),
        userName: z.string(),
        copyCode: z.string(),
        expiresAt: instant,
      }),
    ),
  }),
) {}
export class PickupDto extends createZodDto(z.object({ id, dueOn: date })) {}
export class ReturnedDto extends createZodDto(z.object({ id, returnedAt: instant })) {}
export class MyLoanDto extends createZodDto(loan) {}
export class LoanListDto extends createZodDto(z.object({ items: z.array(loan) })) {}
export class RunDto extends createZodDto(
  z.object({ bookId: id, tokens: z.array(z.string()).length(10) }),
) {}
export class OutboxMessageDto extends createZodDto(
  z.object({ to: z.string(), subject: z.string(), body: z.string(), createdAt: instant }),
) {}
export class AccountsDto extends createZodDto(
  z.object({ password: z.string(), accounts: z.array(z.object({ email: z.string(), role })) }),
) {}
