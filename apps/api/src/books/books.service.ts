import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, getTableColumns, ilike, or, sql } from 'drizzle-orm';
import { Clock } from '../common/clock';
import { Env, ENV } from '../common/env';
import { AppError } from '../common/errors';
import { withBookLock } from '../db/book-lock';
import { Db, DB } from '../db/db';
import { isUniqueViolation } from '../db/errors';
import { books, copies } from '../db/schema';
import { fillAvailableCopies } from '../reservations/queue';
import { AddCopyDto, BookQueryDto, CreateBookDto, UpdateBookDto, UpdateCopyDto } from './books.dto';

const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);

// simulation é interno: não sai nas respostas
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- descartado de propósito
const { simulation: _, ...bookColumns } = getTableColumns(books);

// colunas escritas por extenso: dentro da subconsulta o drizzle não qualifica a tabela externa
const withCounts = {
  ...bookColumns,
  availableCopies: sql<number>`(select count(*)::int from copies c where c.book_id = books.id and c.state = 'available')`,
  queueSize: sql<number>`(select count(*)::int from reservations r where r.book_id = books.id and r.status = 'waiting')`,
};

@Injectable()
export class BooksService {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
  ) {}

  private timing() {
    return { now: this.clock.now(), holdHours: this.env.RESERVATION_HOLD_HOURS };
  }

  async list({ q, limit, offset }: BookQueryDto) {
    // % e _ digitados são texto, não curingas
    const pattern = q && `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const filter = and(
      eq(books.simulation, false),
      pattern ? or(ilike(books.title, pattern), ilike(books.author, pattern)) : undefined,
    );
    const items = await this.db
      .select(withCounts)
      .from(books)
      .where(filter)
      .orderBy(asc(books.title), asc(books.id))
      .limit(limit)
      .offset(offset);
    const [{ total }] = await this.db.select({ total: count() }).from(books).where(filter);
    return { items, total };
  }

  async detail(id: string) {
    const [book] = await this.db.select(withCounts).from(books).where(eq(books.id, id));
    if (!book) throw notFound('Livro não encontrado.');
    const list = await this.db
      .select({ id: copies.id, code: copies.code, state: copies.state })
      .from(copies)
      .where(eq(copies.bookId, id))
      .orderBy(asc(copies.code));
    return { ...book, copies: list };
  }

  async create(data: CreateBookDto) {
    const [book] = await this.db.insert(books).values(data).returning(bookColumns);
    return this.detail(book.id);
  }

  async update(id: string, data: UpdateBookDto) {
    const [book] = await this.db.update(books).set(data).where(eq(books.id, id)).returning(bookColumns);
    if (!book) throw notFound('Livro não encontrado.');
    return this.detail(id);
  }

  addCopy(bookId: string, { code }: AddCopyDto) {
    return withBookLock(this.db, bookId, async (tx) => {
      try {
        const [{ id }] = await tx.insert(copies).values({ bookId, code }).returning();
        await fillAvailableCopies(tx, bookId, this.timing());
        const [copy] = await tx.select().from(copies).where(eq(copies.id, id));
        return copy;
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new AppError(409, 'CODE_TAKEN', 'Já existe um exemplar com esse tombo.');
        }
        throw error;
      }
    });
  }

  async updateCopy(id: string, { state }: UpdateCopyDto) {
    const [found] = await this.db.select().from(copies).where(eq(copies.id, id));
    if (!found) throw notFound('Exemplar não encontrado.');
    return withBookLock(this.db, found.bookId, async (tx) => {
      // relê dentro do bloqueio: o estado pode ter mudado desde a primeira leitura
      const [copy] = await tx.select().from(copies).where(eq(copies.id, id));
      if (copy.state !== 'available' && copy.state !== 'unavailable') {
        throw new AppError(409, 'INVALID_STATE', 'O exemplar está reservado ou emprestado.');
      }
      await tx.update(copies).set({ state }).where(eq(copies.id, id));
      await fillAvailableCopies(tx, found.bookId, this.timing());
      const [updated] = await tx.select().from(copies).where(eq(copies.id, id));
      return updated;
    });
  }
}
