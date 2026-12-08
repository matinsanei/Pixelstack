// Phase-1 multi-tenancy: shopAdminMiddleware + RLS + tenant interceptor,
// exercised as one chain against a live Postgres (scratch DB).
// Needs: PG on localhost:5432 with migrations applied + tenant-roles.sql.
// Skips gracefully when no database is reachable (unit/lint environments).
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client } from "pg";
import { RequestContextStore } from "../src/core/request-context.js";

const DB = {
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  user: process.env.TEST_DB_USER || "app_user",
  password: process.env.TEST_DB_PASSWORD || "app_test_pw_2026_local",
  database: process.env.TEST_DB_NAME || "pixelstack_tenant_test",
};

async function reachable(): Promise<boolean> {
  // Strict gate: connect AND verify the scratch database actually exists on
  // this server. A TCP-accepting server without the scratch DB (common in
  // CI/lint boxes that merely have a flattened postgres on 5432) must SKIP,
  // not half-run — half-runs leave pool clients racing afterAll teardown and
  // surface as "Connection terminated" unhandled rejections (vitest Errors:3).
  const c = new Client({ ...DB, connectionTimeoutMillis: 3000 });
  try {
    await c.connect();
    const scrub = await c.query("SELECT 1");
    if (scrub.rowCount !== 1) return false;
    const hasScratch = await c.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [DB.database],
    );
    return hasScratch.rowCount === 1;
  } catch {
    return false;
  } finally {
    await c.end().catch(() => {});
  }
}

const DB_AVAILABLE = await reachable();

describe.skipIf(!DB_AVAILABLE)("shopAdminMiddleware (live DB chain)", () => {
  let shopAdminMiddleware: typeof import("../src/middlewares/shopAdmin.middleware.js").shopAdminMiddleware;
  let db: typeof import("../src/config/drizzle.js").db;
  let schema: typeof import("../src/db/schema.js");
  let eq: typeof import("drizzle-orm").eq;
  let and: typeof import("drizzle-orm").and;

  const UID = "00000000-0000-0000-0000-0000000000a1";

  const savedEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    // Point the app's pools at the scratch DB BEFORE first import —
    // config/drizzle.ts snapshots env at module load, and the shared
    // vitest env block carries dev-database credentials.
    for (const [k, v] of [
      ["POSTGRES_USER", process.env.TEST_DB_USER || "app_user"],
      ["POSTGRES_PASSWORD", process.env.TEST_DB_PASSWORD || "app_test_pw_2026_local"],
      ["POSTGRES_DB", process.env.TEST_DB_NAME || "pixelstack_tenant_test"],
    ] as const) {
      savedEnv[k] = process.env[k];
      process.env[k] = v;
    }
    ({ shopAdminMiddleware } = await import("../src/middlewares/shopAdmin.middleware.js"));
    ({ db } = await import("../src/config/drizzle.js"));
    schema = await import("../src/db/schema.js");
    ({ eq, and } = await import("drizzle-orm"));

    // Seed inside shopA context (interceptor stamps SET LOCAL).
    await RequestContextStore.run(
      { channelSlug: "default-channel", locale: "en", shopId: "shopA" },
      async () => {
        await db
          .insert(schema.users)
          .values({ id: UID, email: "owner@shopa.test", shopId: "shopA" })
          .onConflictDoNothing();
        await db
          .insert(schema.shopMembers)
          .values({ userId: UID, shopId: "shopA", role: "owner" })
          .onConflictDoNothing();
      },
    );
  });

  afterAll(async () => {
    await RequestContextStore.run(
      { channelSlug: "default-channel", locale: "en", shopId: "shopA" },
      async () => {
        await db
          .delete(schema.shopMembers)
          .where(eq(schema.shopMembers.userId, UID));
        await db.delete(schema.users).where(eq(schema.users.id, UID));
      },
    );
    const { pool } = await import("../src/config/drizzle.js");
    await pool.end().catch(() => {});
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  function runMiddleware(user: object, shopId: string): Promise<unknown> {
    return RequestContextStore.run(
      { channelSlug: "default-channel", locale: "en", shopId },
      () =>
        new Promise((resolve) => {
          const req = { user } as never;
          void shopAdminMiddleware(req, {} as never, ((err?: unknown) =>
            resolve(err ?? null)) as never);
        }),
    );
  }

  it("shop owner passes on their own shop", async () => {
    const err = await runMiddleware({ userId: UID, roles: ["customer"] }, "shopA");
    expect(err).toBeNull();
  });

  it("same user is rejected on another shop", async () => {
    const err = await runMiddleware({ userId: UID, roles: ["customer"] }, "shopB");
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).constructor.name).toBe("ForbiddenError");
  });

  it("platform admin passes on any shop", async () => {
    const err = await runMiddleware({ userId: UID, roles: ["admin"] }, "shopB");
    expect(err).toBeNull();
  });

  it("anonymous (no user) is rejected", async () => {
    const err = await runMiddleware({}, "shopA");
    expect(err).toBeInstanceOf(Error);
  });
});
