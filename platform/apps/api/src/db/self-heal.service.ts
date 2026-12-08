/**
 * Self-healing readiness service for the PixelStack stack.
 *
 * Runs alongside `db:init` on every boot/deploy. It is idempotent and safe to
 * call repeatedly. Its job is to converge the database toward the expected
 * schema WITHOUT failing when the Drizzle migration journal is out of sync or
 * the DB was restored from a backup:
 *
 *   1. Ensure the `app_settings` table exists (DB-backed secrets store).
 *   2. Replay any CREATE TABLE/INDEX statements from the Drizzle migration
 *      files whose target table is still missing in the live database.
 *   3. Ensure the Saleor materialized views exist (CREATE IF NOT EXISTS) and
 *      refresh them.
 *   4. Verify the required environment variables are present (excluding the
 *      secrets that are now managed via the admin panel / app_settings) and
 *      log a clear "all complete / something is missing" report.
 *
 * This service deliberately does NOT depend on the Drizzle journal state —
 * it inspects the live `pg_tables`/`pg_matviews` and self-heals only what is
 * actually missing.
 */

import { Pool as PgPool } from "pg";
import { readdirSync, readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { logger } from "../utils/logger.js";
import { sql } from "drizzle-orm";
import { db, pool as mainPool } from "../config/drizzle.js";
import { getSecret } from "../services/secret-store.service.js";
import { seedRoles, backfillUserRoles } from "./seed-roles.js";

// The only table the API itself owns outside of Drizzle-managed tables.
const SELF_OWNED_TABLES = {
  app_settings: `CREATE TABLE IF NOT EXISTS app_settings (
      key varchar(255) PRIMARY KEY,
      value text NOT NULL,
      updated_at timestamp NOT NULL DEFAULT now()
    )`,
};

// Secrets that are managed via the admin panel / app_settings are NOT required
// in the environment — the service reads them from the DB-backed secret store.
const ADMIN_MANAGED_SECRETS = [
  "SALEOR_ADMIN_AUTH_TOKEN",
  "SALEOR_WEBHOOK_SECRET",
];

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = resolve(__dirname, "../../drizzle");
const VIEWS_DIR = resolve(__dirname, "init-scripts");

export interface ReadinessReport {
  ok: boolean;
  tables: { expected: number; present: number; missing: string[] };
  views: { expected: string[]; present: string[]; missing: string[] };
  env: {
    checked: string[];
    present: string[];
    missing: string[];
    adminManaged: { key: string; set: boolean }[];
  };
}

function isInsideDocker(): boolean {
  return (
    existsSync("/.dockerenv") ||
    (existsSync("/proc/1/cgroup") &&
      readFileSync("/proc/1/cgroup", "utf8").includes("docker"))
  );
}
void isInsideDocker;

async function queryTables(pool: PgPool): Promise<Set<string>> {
  const res = await pool.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
  );
  return new Set(res.rows.map((r) => r.tablename));
}

async function queryMatViews(pool: PgPool): Promise<Set<string>> {
  const res = await pool.query<{ matviewname: string }>(
    `SELECT matviewname FROM pg_matviews WHERE schemaname = 'public'`,
  );
  return new Set(res.rows.map((r) => r.matviewname));
}

/** Ensure the self-owned table exists (idempotent). */
async function ensureSelfOwned(tables: Set<string>): Promise<string[]> {
  const created: string[] = [];
  for (const [name, ddl] of Object.entries(SELF_OWNED_TABLES)) {
    if (!tables.has(name)) {
      await db.execute(ddl);
      created.push(name);
    }
  }
  return created;
}

/** Seed required payment gateways on boot */
async function seedPaymentGateways(): Promise<void> {
  try {
    await db.execute(sql`
      INSERT INTO payment_gateways (slug, name, description, is_active, sort_order, supports, supported_currencies)
      VALUES 
        ('cod', 'پرداخت درب منزل', 'پرداخت هنگام تحویل کالا', true, 100, '{"refunds": false}'::jsonb, '["IRR", "IRT"]'::jsonb),
        ('zarinpal', 'زرین‌پال', 'پرداخت امن آنلاین', true, 10, '{"refunds": true}'::jsonb, '["IRR", "IRT"]'::jsonb)
      ON CONFLICT (slug) DO NOTHING;
    `);
  } catch (err: any) {
    logger.warn(`[SelfHeal] Failed to seed payment gateways: ${err.message}`);
  }
}

/**
 * Replay migration files for tables that are STILL missing in the live DB.
 *
 * We scan the Drizzle SQL files and execute the CREATE TABLE block for every
 * table that is missing in the live database — never DROP/ALTER on existing
 * tables — so this is safe to re-run. Each statement inside a block is
 * executed individually with `IF NOT EXISTS` injected, so a companion
 * statement that already exists (e.g. an index on a table that is present)
 * can never abort the creation of the missing table.
 */
async function ensureMigrationTables(tables: Set<string>): Promise<{
  createdMissing: string[];
  stillMissing: string[];
}> {
  const createdMissing: string[] = [];
  const stillMissing: string[] = [];

  if (!existsSync(MIGRATIONS_DIR)) return { createdMissing, stillMissing };

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = readFileSync(resolve(MIGRATIONS_DIR, file), "utf8");
    const statements = sql.split("--> statement-breakpoint");

    // Group statements by the table they CREATE. We only care about CREATE
    // TABLE blocks; their companion CREATE INDEX / ALTER constraints are
    // executed together when the target table was missing.
    let pendingBlock: { table: string; stmts: string[] } | null = null;

    const flushBlock = async () => {
      if (!pendingBlock || !pendingBlock.stmts.length) return;
      const { table, stmts } = pendingBlock;
      pendingBlock = null;

      let created = false;
      for (const raw of stmts) {
        const stmt = raw.trim();
        if (!stmt) continue;

        // Idempotent variants — safe to replay against a partially-applied DB.
        const idempotentStmt = stmt
          .replace(/^CREATE TABLE /i, "CREATE TABLE IF NOT EXISTS ")
          .replace(/^CREATE UNIQUE INDEX /i, "CREATE UNIQUE INDEX IF NOT EXISTS ")
          .replace(/^CREATE INDEX /i, "CREATE INDEX IF NOT EXISTS ");

        const isCreateTable = /^CREATE TABLE/i.test(idempotentStmt);
        try {
          await db.execute(idempotentStmt);
          if (isCreateTable) created = true;
        } catch (err) {
          if (isCreateTable) {
            // CREATE TABLE IF NOT EXISTS is NOT race-atomic in PostgreSQL: if
            // a concurrent process created the table between our pg_tables
            // check and this CREATE, we get a catalog conflict. Re-check the
            // live catalog before giving up.
            const liveNow = await queryTables(mainPool);
            if (liveNow.has(table)) {
              created = true;
              continue;
            }
            logger.warn(
              `[SelfHeal] Could not create missing table ${table}: ${(err as Error).message
              } `,
            );
            stillMissing.push(table);
            return;
          }
          // Companion statement (constraint/index) already present — harmless.
          logger.debug(
            `[SelfHeal] Skipped companion statement for ${table}(already present ?): ${(err as Error).message
            } `,
          );
        }
      }

      if (created) {
        createdMissing.push(table);
        tables.add(table);
      }
    };

    for (const raw of statements) {
      const stmt = raw.trim();
      if (!stmt) continue;

      const createTableMatch = stmt.match(
        /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?(?:"?)([a-z0-9_]+)/i,
      );
      if (createTableMatch) {
        // Execute (not discard) the previous pending block first.
        await flushBlock();

        const table = createTableMatch[1];
        if (!table) continue;
        if (!tables.has(table)) {
          // Pinpoint log: replay is the last-resort path (official migrate
          // skipped this table). If the process ever dies here again, this
          // line names the exact table + file — no more blind debugging.
          logger.info(`[SelfHeal] Replaying missing table ${table} from ${file}`);
          pendingBlock = { table, stmts: [stmt] };
        }
        continue;
      }

      if (pendingBlock) {
        // CREATE INDEX / ALTER that belongs to the missing table's block.
        pendingBlock.stmts.push(stmt);
      }
    }

    await flushBlock();
  }

  return { createdMissing, stillMissing };
}

/** Ensure the Saleor materialized views exist and refresh them. */
async function ensureViews(): Promise<{
  expected: string[];
  present: string[];
  missing: string[];
}> {
  const viewSql = resolve(VIEWS_DIR, "create-views.sql");
  if (!existsSync(viewSql)) {
    logger.warn("[SelfHeal] create-views.sql not found — skipping views");
    return { expected: [], present: [], missing: [] };
  }

  // Single-line template: the old multi-line version injected a newline +
  // spaces into the password/host, silently breaking every saleor-db
  // connection (ensureViews always warned, views never converged).
  const saleorDbUrl =
    process.env.SALEOR_DB_URL_WRITE ||
    `postgres://${process.env.SALEOR_DB_USER ?? "saleor"}:${process.env.SALEOR_DB_PASSWORD}@${process.env.SALEOR_DB_HOST ?? "saleor-db"}:${process.env.SALEOR_DB_PORT ?? "5432"}/${process.env.SALEOR_DB_NAME ?? "saleor"}`;

  const expected = ["product_details_view", "products_search_view"];

  try {
    const pool = new PgPool({ connectionString: saleorDbUrl, max: 1 });
    try {
      // create-views.sql is idempotent (DO block + CREATE IF NOT EXISTS +
      // refresh). Safe to run even when all views already exist.
      const sqlText = readFileSync(viewSql, "utf8");
      await pool.query(sqlText);

      const after = await queryMatViews(pool);
      const present = expected.filter((v) => after.has(v));
      const stillMissing = expected.filter((v) => !after.has(v));
      return { expected, present, missing: stillMissing };
    } finally {
      await pool.end();
    }
  } catch (err) {
    logger.warn(
      `[SelfHeal] Could not reach saleor-db for views: ${(err as Error).message}`,
    );
    return { expected, present: [], missing: expected };
  }
}

/**
 * Verify required environment variables are present, EXCLUDING the secrets
 * managed through the admin panel / app_settings.
 */
function checkEnv(): ReadinessReport["env"] {
  // Fleet: SHOPS_JSON replaces the single-shop SALEOR_* env when set.
  const fleetMode = !!(process.env.SHOPS_JSON && process.env.SHOPS_JSON.trim());
  const REQUIRED = [
    "JWT_ACCESS_SECRET",
    "JWT_REFRESH_SECRET",
    ...(fleetMode ? ["SHOPS_JSON"] : ["SALEOR_API_URL"]),
    "POSTGRES_PASSWORD",
    "PAYLOAD_CMS_URL",
    ...(fleetMode ? [] : ["SALEOR_DB_PASSWORD", "SALEOR_DB_HOST", "SALEOR_DB_USER", "SALEOR_DB_NAME"]),
    "MINIO_ROOT_USER",
    "MINIO_ROOT_PASSWORD",
    "REDIS_URL",
  ];

  const adminManaged = ADMIN_MANAGED_SECRETS.map((key) => ({
    key,
    set: Boolean(getSecret(key)),
  }));

  // Only the ones NOT in the admin-managed list are strictly required.
  const checked = REQUIRED.filter((k) => !ADMIN_MANAGED_SECRETS.includes(k));
  const present = checked.filter((k) => Boolean(process.env[k]));
  const missing = checked.filter((k) => !process.env[k] && !getSecret(k));

  return { checked, present, missing, adminManaged };
}

/** Full convergence + report. Idempotent — safe on every boot. */
export async function runSelfHeal(): Promise<ReadinessReport> {
  const report: ReadinessReport = {
    ok: true,
    tables: { expected: 0, present: 0, missing: [] },
    views: { expected: [], present: [], missing: [] },
    env: { checked: [], present: [], missing: [], adminManaged: [] },
  };

  logger.info("[SelfHeal] Starting convergence check…");

  // 1. app_settings — owned by the API, always ensure it.
  let liveTables = await queryTables(mainPool);
  const selfCreated = await ensureSelfOwned(liveTables);
  if (selfCreated.length) {
    logger.info(`[SelfHeal] Created self-owned table(s): ${selfCreated.join(", ")}`);
    liveTables = await queryTables(mainPool);
  }

  // 2. Replay migration CREATE TABLE blocks for still-missing tables.
  const { createdMissing, stillMissing } = await ensureMigrationTables(liveTables);
  if (createdMissing.length) {
    logger.info(`[SelfHeal] Created missing table(s) via migrations: ${createdMissing.join(", ")}`);
  }

  // 2b. RBAC tables were just recreated — populate the default roles and
  // backfill user-role links so the admin panel works without a redeploy.
  if (createdMissing.some((t) => t === "roles" || t === "user_roles")) {
    try {
      await seedRoles(db);
      await backfillUserRoles(db);
      logger.info("[SelfHeal] Re-seeded roles after recreating missing RBAC tables.");
    } catch (err) {
      logger.warn(
        `[SelfHeal] Role seed after table recreation failed: ${(err as Error).message}`,
      );
    }
  }

  // 2c. Seed necessary payment gateways
  await seedPaymentGateways();

  const presentTables = liveTables;

  // 3. Saleor views (against saleor-db).
  const views = await ensureViews();
  report.views = views;

  // 4. Environment check (excluding admin-managed secrets).
  report.env = checkEnv();

  report.tables = {
    expected: presentTables.size,
    present: presentTables.size,
    missing: stillMissing,
  };

  const allTablesOk = stillMissing.length === 0;
  const allViewsOk = report.views.missing.length === 0;
  const allEnvOk = report.env.missing.length === 0;

  report.ok = allTablesOk && allViewsOk && allEnvOk;

  logger.info(
    `[SelfHeal] Tables: ${report.tables.expected} present, ${report.tables.missing.length} missing`,
  );
  logger.info(
    `[SelfHeal] Views: ${report.views.present.length}/${report.views.expected.length} present`,
  );
  logger.info(
    `[SelfHeal] Env: ${report.env.present.length}/${report.env.checked.length} required present`,
  );
  report.env.adminManaged.forEach((a) =>
    logger.info(
      `[SelfHeal] Admin-managed secret ${a.key}: ${a.set ? "SET (via app_settings)" : "NOT SET (enter via admin panel → Settings → Environment)"}`,
    ),
  );

  if (report.ok) {
    logger.info("✅ [SelfHeal] All systems healthy — tables, views and env are complete.");
  } else {
    logger.warn(
      "⚠️ [SelfHeal] Some items missing: " +
      [
        stillMissing.length ? `tables: ${stillMissing.join(", ")}` : "",
        report.views.missing.length ? `views: ${report.views.missing.join(", ")}` : "",
        report.env.missing.length ? `env: ${report.env.missing.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" | "),
    );
  }

  return report;
}

// Allow running as a standalone script: `tsx src/db/self-heal.service.ts`
if (
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("self-heal")
) {
  runSelfHeal()
    .then((report) => {
      process.exit(report.ok ? 0 : 1);
    })
    .catch((err) => {
      logger.error("[SelfHeal] Fatal:", err);
      process.exit(1);
    });
}