/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
// API para os testes no navegador: banco próprio, recriado a cada execução, em modo demonstração
const { Client } = require('pg');
const { createDb, migrateDb } = require('../dist/db/db');

const url = process.env.DATABASE_URL;

async function main() {
  const admin = new URL(url);
  const name = admin.pathname.slice(1);
  if (!name.endsWith('_e2e')) throw new Error('este script só recria bancos terminados em _e2e');
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await client.query(`CREATE DATABASE "${name}"`);
  await client.end();
  const db = createDb(url);
  await migrateDb(db);
  await db.$client.end();
  require('../dist/main');
}

void main();
