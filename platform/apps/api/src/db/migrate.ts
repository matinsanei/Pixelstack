import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, PoolClient } from 'pg';
import * as dotenv from 'dotenv';
import * as schema from './schema.js';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { readFileSync, existsSync } from 'fs';
import { seedRoles, backfillUserRoles } from './seed-roles.js';
import {
  splitStatements,
  classifyStatement,
  isToleratedError,
  hashFileContent,
  folderFingerprint,
} from './migrate-plan.js';

dotenv.config();

// ─────────────────────────────────────────────────────────────────────────
// Convergent boot migrator.
//
// Every boot reconciles the schema FROM SCRATCH: each _journal.json entry
// runs in idx order unless its exact content-hash is already journaled.
// DDL "already exists" errors are convergence noise and absorbed; DML runs
// strict; anything else fails LOUD (non-zero exit breaks the deploy —
// never boot half-migrated).
//
// Deliberately NOT used: drizzle's migrate() (its wall-clock high-water
// mark silently skipped migrations twice in Oct 2026) and any comparison
// of journal `when` timestamps (informational only, see migrate-plan.ts).
// ─────────────────────────────────────────────────────────────────────────

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const dbUrl = `postgres://${process.env.POSTGRES_USER || 'pixelstack'}:${process.env.POSTGRES_PASSWORD}@${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}/${process.env.POSTGRES_DB || 'pixelstack_db'}`;

const JOURNAL_SCHEMA = 'drizzle';
const JOURNAL_TABLE = `${JOURNAL_SCHEMA}.__drizzle_migrations`;
const META_TABLE = `${JOURNAL_SCHEMA}._meta`;
const LOCK_TABLE = `${JOURNAL_SCHEMA}._migrate_lock`;
const FINGERPRINT_KEY = 'schema_fingerprint';
// Peer-wait ceiling: a stuck peer must NEVER hang the boot forever (the
// Oct 2026 advisory-lock hang bricked a deploy for 600s+ with zero logs).
const LOCK_WAIT_MS = 10 * 60 * 1000;
const LOCK_POLL_MS = 3000;

const pool = new Pool({ connectionString: dbUrl });
const db = drizzle(pool, { schema });

function pgCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

async function fatal(message: string, client: PoolClient): Promise<never> {
  console.error(`[migrate] FATAL: ${message}`);
  try {
    await client.query('ROLLBACK');
  } catch {
    /* rollback is best-effort; the exit code is what matters */
  }
  client.release();
  await pool.end();
  process.exit(1);
}

console.log('Running migrations...');
const migrationsFolder = resolve(__dirname, '../../drizzle');

const client = await pool.connect();
try {
  await client.query('SET statement_timeout = 0');
  // Peer serialization via a ROW lock, not pg_advisory_lock: advisory
  // locks are SESSION-scoped, and under PgBouncer transaction-pooling the
  // session outlives the migrator process — a killed migrator leaks the
  // lock forever and bricks every later boot with zero logs (Oct 2026).
  // A FOR UPDATE row lock is transaction-scoped: the winner holds it for
  // the whole run (all statements execute inside ONE transaction, so a
  // failed boot rolls back atomically), the loser polls with NOWAIT, and
  // a dead peer releases it automatically on disconnect. Correct under
  // PgBouncer AND direct connections.
  await client.query(`CREATE SCHEMA IF NOT EXISTS ${JOURNAL_SCHEMA}`);
  await client.query(
    `CREATE TABLE IF NOT EXISTS ${LOCK_TABLE} (id INT PRIMARY KEY, locked_by TEXT NOT NULL DEFAULT '', locked_at BIGINT NOT NULL DEFAULT 0)`,
  );
  await client.query(
    `INSERT INTO ${LOCK_TABLE}(id) VALUES (1) ON CONFLICT (id) DO NOTHING`,
  );
  await client.query(
    `CREATE TABLE IF NOT EXISTS ${JOURNAL_TABLE} (id SERIAL PRIMARY KEY, hash TEXT NOT NULL, created_at BIGINT)`,
  );
  await client.query(
    `CREATE TABLE IF NOT EXISTS ${META_TABLE} (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  );
  // Take the leadership lock: NOWAIT so a stuck peer shows up as a clear
  // log line (never a silent hang), bounded wait so boot always resolves.
  await client.query('BEGIN');
  const lockStart = Date.now();
  for (;;) {
    try {
      await client.query(`SELECT * FROM ${LOCK_TABLE} WHERE id = 1 FOR UPDATE NOWAIT`);
      break;
    } catch (err) {
      if (pgCode(err) !== '55P03') {
        await fatal(`leadership lock query failed [${pgCode(err) ?? 'no-code'}] ${(err as Error).message}`, client);
      }
      await client.query('ROLLBACK');
      if (Date.now() - lockStart > LOCK_WAIT_MS) {
        await fatal(
          `another migrator holds the leadership lock for >${LOCK_WAIT_MS / 60000}min. ` +
            `Check for a stuck init/api migrator (pg_stat_activity) and terminate it.`,
          client,
        );
      }
      console.log('[migrate] peer migrator is running — waiting for the leadership lock…');
      await new Promise((r) => setTimeout(r, LOCK_POLL_MS));
      await client.query('BEGIN');
    }
  }
  // Self-cleanup for double-inserted journal rows (manual backfills):
  // identical (hash, created_at) twice is bookkeeping noise, never history.
  // Runs under the leadership lock, inside the run transaction.
  try {
    await client.query(
      `DELETE FROM ${JOURNAL_TABLE} a USING ${JOURNAL_TABLE} b WHERE a.ctid < b.ctid AND a.hash = b.hash AND a.created_at = b.created_at`,
    );
  } catch (err) {
    console.warn(`[migrate] journal dedupe skipped: ${(err as Error).message}`);
  }

  const metaPath = resolve(migrationsFolder, 'meta', '_journal.json');
  if (!existsSync(metaPath)) {
    await fatal(`journal not found at ${metaPath}`, client);
  }
  const journal = JSON.parse(readFileSync(metaPath, 'utf8'));
  const entries: Array<{ idx: number; tag: string; when: number }> = [
    ...((journal.entries ?? []) as Array<{ idx: number; tag: string; when: number }>),
  ].sort((a, b) => a.idx - b.idx);

  // Future-dated `when` values are a smell (the Oct 2026 poison), but they
  // no longer gate anything — log once, never fail on them.
  const nowMs = Date.now();
  for (const e of entries) {
    if (Number(e.when) > nowMs) {
      console.warn(`[migrate] note: journal entry ${e.tag} is future-dated (informational only)`);
      break;
    }
  }

  const pairs: Array<{ idx: number; tag: string; hash: string; file: string }> = [];
  for (const e of entries) {
    const file = resolve(migrationsFolder, `${e.tag}.sql`);
    if (!existsSync(file)) {
      console.warn(`[migrate] note: ${e.tag}.sql missing from folder — history only, skipping`);
      continue;
    }
    pairs.push({ idx: e.idx, tag: e.tag, hash: hashFileContent(readFileSync(file)), file });
  }
  const fingerprint = folderFingerprint(pairs);

  const metaRows = await client.query(`SELECT value FROM ${META_TABLE} WHERE key = '${FINGERPRINT_KEY}'`);
  const converged = metaRows.rows[0]?.value === fingerprint;

  let appliedNow = 0;
  let skippedKnown = 0;
  if (converged) {
    console.log(`[migrate] schema converged (${pairs.length} files, fp=${fingerprint.slice(0, 12)}) — nothing to do`);
  } else {
    const appliedRows = await client.query(`SELECT hash FROM ${JOURNAL_TABLE}`);
    const applied = new Set((appliedRows.rows as Array<{ hash: string }>).map((r) => String(r.hash)));
    for (const p of pairs) {
      if (applied.has(p.hash)) {
        skippedKnown += 1;
        continue;
      }
      const raw = readFileSync(p.file, 'utf8');
      const statements = splitStatements(raw);
      for (let i = 0; i < statements.length; i += 1) {
        const stmt = statements[i] as string;
        const kind = classifyStatement(stmt);
        try {
          await client.query(stmt);
        } catch (err) {
          if (isToleratedError(pgCode(err), kind)) {
            console.log(`[migrate] converged-noise ${p.tag}#${i + 1} [${pgCode(err)}] — already applied, continuing`);
            continue;
          }
          await fatal(
            `${p.tag}#${i + 1} [${pgCode(err) ?? 'no-code'}] ${(err as Error).message}\n` +
              `  statement preview: ${stmt.slice(0, 200).replace(/\s+/g, ' ')}\n` +
              `  Fix the migration file (forward-only — never edit-then-expect-retry of DML).`,
            client,
          );
        }
      }
      await client.query(`INSERT INTO ${JOURNAL_TABLE}(hash, created_at) VALUES ($1, $2)`, [
        p.hash,
        Date.now(),
      ]);
      applied.add(p.hash);
      appliedNow += 1;
      console.log(`[migrate] applied ${p.tag} (${statements.length} statements)`);
    }
    await client.query(
      `INSERT INTO ${META_TABLE}(key, value) VALUES ('${FINGERPRINT_KEY}', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [fingerprint],
    );
    console.log(`[migrate] folder=${migrationsFolder} applied_now=${appliedNow} skipped_known=${skippedKnown} fp=${fingerprint.slice(0, 12)}`);
  }

  // Commit releases the leadership row lock atomically with the run:
  // either the whole folder converged or nothing did — a failed boot can
  // never leave a half-recorded journal behind.
  await client.query('COMMIT');
} finally {
  client.release();
}
console.log('Migrations complete.');

try {
  await seedRoles(db);
  await backfillUserRoles(db);
  console.log('Role seed complete.');
} catch (err) {
  // A migration may be marked applied in the journal while its tables are
  // still missing (e.g. restored DB). SelfHeal recreates missing tables on
  // server boot and re-seeds roles, so a seed failure here is not fatal.
  console.warn(
    `⚠️  Role seed skipped — will be re-run via SelfHeal: ${(err as Error).message}`,
  );
}

await pool.end();
