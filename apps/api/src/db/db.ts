import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import * as schema from './schema';

export type Db = NodePgDatabase<typeof schema> & { $client: Pool };
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export const DB = Symbol('DB');

export const createDb = (url: string): Db =>
  drizzle(new Pool({ connectionString: url }), { schema });

export const migrateDb = (db: Db) =>
  migrate(db, { migrationsFolder: resolve(__dirname, '../../drizzle') });
