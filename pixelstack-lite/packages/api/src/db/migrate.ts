import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbUrl = `postgres://${process.env.POSTGRES_USER || 'pixelstack'}:${process.env.POSTGRES_PASSWORD || 'pixelstack_secure_password_2025'}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.POSTGRES_DB || 'pixelstack_db'}`;

const pool = new Pool({ connectionString: dbUrl });
const db = drizzle(pool);

console.log('Running migrations...');
await migrate(db, { migrationsFolder: resolve(__dirname, '../../drizzle') });
console.log('Migrations complete.');

await pool.end();
