import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as schema from './schema.js';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { seedRoles, backfillUserRoles } from './seed-roles.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbUrl = `postgres://${process.env.POSTGRES_USER || 'pixelstack'}:${process.env.POSTGRES_PASSWORD}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.POSTGRES_DB || 'pixelstack_db'}`;

const pool = new Pool({ connectionString: dbUrl });
const db = drizzle(pool, { schema });

console.log('Running migrations...');
await migrate(db, { migrationsFolder: resolve(__dirname, '../../drizzle') });
console.log('Migrations complete.');

try {
  await seedRoles(db);
  await backfillUserRoles(db);
  console.log('Role seed complete.');
} catch (err) {
  // A migration may be marked applied in the Drizzle journal while its tables
  // are still missing (e.g. restored DB). SelfHeal recreates missing tables on
  // server boot and re-seeds roles, so a seed failure here is not fatal.
  console.warn(
    `⚠️  Role seed skipped — will be re-run via SelfHeal: ${(err as Error).message}`,
  );
}

await pool.end();
