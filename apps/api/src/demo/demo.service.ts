import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { desc, like, notLike, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { Clock } from '../common/clock';
import { Env, ENV } from '../common/env';
import { Db, DB } from '../db/db';
import { books, copies, demoState, outbox, users } from '../db/schema';
import { DEMO_DOMAIN, DEMO_LIBRARIAN, DEMO_PASSWORD, DEMO_RIVALS, DEMO_STUDENTS, seedDemo } from './demo-data';

const RESET_EVERY_MS = 60 * 60 * 1000;

@Injectable()
export class DemoService implements OnApplicationBootstrap {
  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(ENV) private readonly env: Env,
    private readonly clock: Clock,
    private readonly jwt: JwtService,
  ) {}

  /** A API gratuita dorme: ao acordar, restaura sem esperar a primeira varredura. */
  onApplicationBootstrap() {
    return this.resetIfStale();
  }

  /** APAGA TODOS OS DADOS. Só roda com DEMO_MODE=true. */
  async resetIfStale() {
    if (!this.env.DEMO_MODE) return;
    await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext('demo-reset'))`);
      const now = this.clock.now();
      const [state] = await tx.select().from(demoState);
      if (state && now.getTime() - state.lastResetAt.getTime() < RESET_EVERY_MS) return;
      // sem reset anterior, só apaga se não houver ninguém de fora: protege de um DATABASE_URL errado
      if (!state) {
        const [real] = await tx.select({ id: users.id }).from(users).where(notLike(users.email, '%tombo.local')).limit(1);
        if (real) {
          throw new Error('DEMO_MODE recusado: o banco tem contas reais. Use um banco vazio para a demonstração.');
        }
      }
      await tx.execute(
        sql`truncate users, books, copies, reservations, loans, outbox, demo_state restart identity cascade`,
      );
      await seedDemo(tx);
      await tx.insert(demoState).values({ lastResetAt: now });
    });
  }

  /** Cada simulação ganha o próprio livro, para um visitante não atrapalhar outro. */
  async createRun() {
    const suffix = randomUUID().slice(0, 8);
    const bookId = await this.db.transaction(async (tx) => {
      const [book] = await tx
        .insert(books)
        .values({ title: `Disputa ${suffix}`, author: 'Simulação', simulation: true })
        .returning({ id: books.id });
      await tx.insert(copies).values({ bookId: book.id, code: `SIM-${suffix}` });
      return book.id;
    });
    const tokens = await Promise.all(
      DEMO_RIVALS.map(({ id, role }) =>
        this.jwt.signAsync({ sub: id, role }, { expiresIn: '10m' }),
      ),
    );
    return { bookId, tokens };
  }

  accounts() {
    return {
      password: DEMO_PASSWORD,
      accounts: [DEMO_LIBRARIAN, ...DEMO_STUDENTS].map(({ email, role }) => ({ email, role })),
    };
  }

  outbox() {
    return this.db
      .select({
        to: outbox.recipient,
        subject: outbox.subject,
        body: outbox.body,
        createdAt: outbox.createdAt,
      })
      .from(outbox)
      .where(like(outbox.recipient, `%${DEMO_DOMAIN}`))
      .orderBy(desc(outbox.createdAt))
      .limit(50);
  }
}
