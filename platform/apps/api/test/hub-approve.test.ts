// Hub approval chain: DNS + node ensure (both faked) against live scratch DB.
// Skips gracefully without a database.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client } from "pg";

const TEST_DB = {
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432", 10),
  user: process.env.TEST_DB_USER || "app_user",
  password: process.env.TEST_DB_PASSWORD || "app_test_pw_2026_local",
  database: process.env.TEST_DB_NAME || "pixelstack_tenant_test",
};

async function reachable(): Promise<boolean> {
  const c = new Client({ ...TEST_DB, connectionTimeoutMillis: 3000 });
  try {
    await c.connect();
    await c.end();
    return true;
  } catch {
    return false;
  }
}

const DB_AVAILABLE = await reachable();
const savedEnv: Record<string, string | undefined> = {};

describe.skipIf(!DB_AVAILABLE)("hub approval chain (live DB, faked DNS/node)", () => {
  let approveApplication: typeof import("../src/services/hub-provision.service.js").approveApplication;
  let db: typeof import("../src/config/drizzle.js").db;
  let schema: typeof import("../src/db/schema.js");
  let eq: typeof import("drizzle-orm").eq;

  const ensured: string[] = [];
  const deps = {
    verifyDomain: async () => {},
    ensureSubdomain: async (slug: string) => ({ fqdn: `${slug}.artemify.cloud`, recordId: "rec-x" }),
    ensureNode: async (shopId: string) => {
      ensured.push(shopId);
      return { shopId };
    },
  };

  beforeAll(async () => {
    for (const [k, v] of [
      ["POSTGRES_USER", TEST_DB.user],
      ["POSTGRES_PASSWORD", TEST_DB.password],
      ["POSTGRES_DB", TEST_DB.database],
      ["SHOPS_JSON", JSON.stringify([{ id: "default" }, { id: "hubshop", channelSlug: "hubshop" }, { id: "byodshop", channelSlug: "byodshop" }])],
    ] as const) {
      savedEnv[k] = process.env[k];
      process.env[k] = v;
    }
    ({ approveApplication } = await import("../src/services/hub-provision.service.js"));
    ({ db } = await import("../src/config/drizzle.js"));
    schema = await import("../src/db/schema.js");
    ({ eq } = await import("drizzle-orm"));

    // Decider user (FK target for decided_by).
    await db
      .insert(schema.users)
      .values({ id: "00000000-0000-0000-0000-0000000000c1", email: "root@hub.test" })
      .onConflictDoNothing();
    await db.insert(schema.hubApplications).values([
      { slug: "hubshop", name: "Hub Shop", contactEmail: "a@b.co", status: "pending" },
      { slug: "byodshop", name: "BYOD", domain: "shop.example.com", contactEmail: "c@d.co", status: "pending" },
      { slug: "ghostshop", name: "Ghost", contactEmail: "g@h.co", status: "pending" },
    ]);
  });

  afterAll(async () => {
    try {
      const { pool } = await import("../src/config/drizzle.js");
      await db
        .delete(schema.hubApplications)
        .where(eq(schema.hubApplications.slug, "hubshop"));
      await db
        .delete(schema.hubApplications)
        .where(eq(schema.hubApplications.slug, "byodshop"));
      await db
        .delete(schema.hubApplications)
        .where(eq(schema.hubApplications.slug, "ghostshop"));
      await db
        .delete(schema.users)
        .where(eq(schema.users.id, "00000000-0000-0000-0000-0000000000c1"));
      await pool.end().catch(() => {});
    } finally {
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });

  async function appId(slug: string): Promise<string> {
    const rows = await db
      .select({ id: schema.hubApplications.id })
      .from(schema.hubApplications)
      .where(eq(schema.hubApplications.slug, slug))
      .limit(1);
    return rows[0]!.id;
  }

  it("auto-subdomain path: active + NOINDEX", async () => {
    const out = await approveApplication(
      await appId("hubshop"),
      "00000000-0000-0000-0000-0000000000c1",
      deps,
    );
    expect(out).toMatchObject({
      shopId: "hubshop",
      status: "active",
      address: "hubshop.artemify.cloud",
      indexable: false,
    });
    expect(ensured).toContain("hubshop");
    const rows = await db
      .select()
      .from(schema.hubApplications)
      .where(eq(schema.hubApplications.slug, "hubshop"))
      .limit(1);
    expect(rows[0]!.status).toBe("active");
    expect(rows[0]!.assignedSubdomain).toBe("hubshop.artemify.cloud");
  });

  it("BYOD path: active + INDEXABLE on own domain", async () => {
    const out = await approveApplication(await appId("byodshop"), "admin-1", deps);
    expect(out).toMatchObject({
      shopId: "byodshop",
      status: "active",
      address: "shop.example.com",
      indexable: true,
    });
    expect(ensured).toContain("byodshop");
  });

  it("unregistered shop id fails closed (no silent share)", async () => {
    // ghostshop is NOT in SHOPS_JSON → approval must refuse, not provision.
    await expect(approveApplication(await appId("ghostshop"), "admin-1", deps)).rejects.toThrow(
      /not in SHOPS_JSON/,
    );
    expect(ensured).not.toContain("ghostshop");
  });

  it("re-approving an active shop is idempotent", async () => {
    const out = await approveApplication(await appId("hubshop"), "admin-1", deps);
    expect(out.status).toBe("active");
  });
});
