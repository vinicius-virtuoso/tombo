import { hash } from 'argon2';
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { createDb } from './db';
import { users } from './schema';

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const env = z
    .object({
      DATABASE_URL: z.url(),
      SEED_LIBRARIAN_EMAIL: z.email().toLowerCase(),
      SEED_LIBRARIAN_PASSWORD: z.string().min(8),
    })
    .parse(process.env);
  const db = createDb(env.DATABASE_URL);
  await db
    .insert(users)
    .values({
      name: 'Bibliotecário',
      email: env.SEED_LIBRARIAN_EMAIL,
      passwordHash: await hash(env.SEED_LIBRARIAN_PASSWORD),
      role: 'LIBRARIAN',
    })
    .onConflictDoNothing();
  await db.$client.end();
}

void main();
