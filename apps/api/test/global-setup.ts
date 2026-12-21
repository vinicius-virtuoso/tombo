import { Client } from 'pg';
import { createDb, migrateDb } from '../src/db/db';
import { TEST_DATABASE_URL } from './test-env';

export default async function globalSetup() {
  const url = new URL(TEST_DATABASE_URL);
  const name = url.pathname.slice(1);
  if (!name.endsWith('_test')) throw new Error('os testes só recriam bancos terminados em _test');
  url.pathname = '/postgres';
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  // banco de teste sempre recriado: as migrations rodam do zero a cada execução
  await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE "${name}"`);
  await client.end();

  const db = createDb(TEST_DATABASE_URL);
  await migrateDb(db);
  await db.$client.end();
}
