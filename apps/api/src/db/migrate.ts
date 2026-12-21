import { existsSync } from 'node:fs';
import { createDb, migrateDb } from './db';

async function main() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const db = createDb(process.env.DATABASE_URL!);
  await migrateDb(db);
  await db.$client.end();
}

void main();
