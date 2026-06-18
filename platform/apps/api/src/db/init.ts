/**
 * db:init — Idempotent database initialisation
 *
 * Safe to run on every deploy or `docker compose up`. Never fails on an
 * already-initialised database; never silently skips new migrations.
 *
 * Detects environment automatically:
 *   - Inside Docker  → connects to saleor-db directly over TCP
 *   - Host machine   → pipes SQL through `docker exec pixelstack_saleor_db psql`
 *
 * Steps:
 *   1. Drizzle migrations  → pixelstack_db  (tracked in drizzle.__drizzle_migrations)
 *   2. Saleor views        → saleor_db      (CREATE IF NOT EXISTS + REFRESH CONCURRENTLY)
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool as PgPool } from 'pg';
import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── helpers ─────────────────────────────────────────────────────────────────

const step = (msg: string) => process.stdout.write(`\n▶  ${msg}\n`);
const ok   = (msg: string) => process.stdout.write(`   ✅ ${msg}\n`);
const info = (msg: string) => process.stdout.write(`   ℹ  ${msg}\n`);
function fail(msg: string, err: unknown): never {
  process.stderr.write(`   ❌ ${msg}: ${(err as Error).message}\n`);
  process.exit(1);
}

/** True when this process is running inside a Docker container. */
function isInsideDocker(): boolean {
  return existsSync('/.dockerenv') ||
    (existsSync('/proc/1/cgroup') &&
      readFileSync('/proc/1/cgroup', 'utf8').includes('docker'));
}

// ─── Step 1 — Drizzle migrations (pixelstack_db) ─────────────────────────────

step('Running Drizzle migrations on pixelstack_db …');

const localDbUrl = [
  'postgres://',
  process.env.POSTGRES_USER     ?? 'pixelstack',
  ':',
  process.env.POSTGRES_PASSWORD ?? 'pixelstack_secure_password_2025',
  '@',
  process.env.DB_HOST           ?? 'localhost',
  ':',
  process.env.DB_PORT           ?? '5432',
  '/',
  process.env.POSTGRES_DB       ?? 'pixelstack_db',
].join('');

const localPool = new PgPool({ connectionString: localDbUrl, max: 1 });
const db = drizzle(localPool);

try {
  await migrate(db, {
    migrationsFolder: resolve(__dirname, '../../drizzle'),
  });
  ok('All Drizzle migrations applied.');
} catch (err) {
  fail('Drizzle migration failed', err);
} finally {
  await localPool.end();
}

// ─── Step 2 — Saleor materialized views ──────────────────────────────────────

step('Ensuring Saleor materialized views …');

const viewsSql = readFileSync(
  resolve(__dirname, 'init-scripts/create-views.sql'),
  'utf8',
);

if (isInsideDocker()) {
  // Inside Docker: connect directly over the internal network
  info('Running inside Docker — connecting directly to saleor-db.');

  const saleorDbUrl = process.env.SALEOR_DB_URL_WRITE
    ?? `postgres://${process.env.SALEOR_DB_USER ?? 'saleor'}:${process.env.SALEOR_DB_PASSWORD ?? 'strongSaleorPassword123'}@${process.env.SALEOR_DB_HOST ?? 'saleor-db'}:${process.env.SALEOR_DB_PORT ?? '5432'}/${process.env.SALEOR_DB_NAME ?? 'saleor'}`;

  const saleorPool = new PgPool({ connectionString: saleorDbUrl, max: 1 });
  try {
    await saleorPool.query(viewsSql);
    ok('Saleor views ready (direct TCP).');
  } catch (err) {
    fail('Saleor view init failed', err);
  } finally {
    await saleorPool.end();
  }
} else {
  // Host machine: pipe SQL through docker exec (no exposed port needed)
  info('Running on host — using docker exec to reach saleor-db.');

  const container = process.env.SALEOR_DB_CONTAINER ?? 'pixelstack_saleor_db';
  const dbUser    = process.env.SALEOR_DB_USER       ?? 'saleor';
  const dbName    = process.env.SALEOR_DB_NAME        ?? 'saleor';

  // Write SQL to stdin of psql running inside the container
  try {
    execSync(
      `docker exec -i ${container} psql -U ${dbUser} -d ${dbName}`,
      { input: viewsSql, stdio: ['pipe', 'inherit', 'inherit'] },
    );
    ok('Saleor views ready (docker exec).');
  } catch (err) {
    fail('Saleor view init failed (docker exec)', err);
  }
}

process.stdout.write('\n🎉  Database init complete.\n\n');
