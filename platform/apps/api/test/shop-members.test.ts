// Phase-1 multi-tenancy: shop-members API e2e (supertest + live scratch DB).
// Mini app (platform-admin stub user) — exercises routing, validation,
// last-owner guard, and RLS scoping end to end. Skips without a database.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { Client } from "pg";
import express from "express";
import request from "supertest";
import { RequestContextStore } from "../src/core/request-context.js";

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
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let app: any = null;

const U1 = "00000000-0000-0000-0000-0000000000b1";
const U2 = "00000000-0000-0000-0000-0000000000b2";

describe.skipIf(!DB_AVAILABLE)("shop-members routes (live e2e)", () => {
  beforeAll(async () => {
    for (const [k, v] of [
      ["POSTGRES_USER", TEST_DB.user],
      ["POSTGRES_PASSWORD", TEST_DB.password],
      ["POSTGRES_DB", TEST_DB.database],
      // Two-shop registry for withParamShop validation (parsed at import).
      ["SHOPS_JSON", JSON.stringify([{ id: "default" }, { id: "shopA" }])],
    ] as const) {
      savedEnv[k] = process.env[k];
      process.env[k] = v;
    }
    const [{ default: router }, { db }, schema] = (await Promise.all([
      import("../src/routes/admin/shop-members.routes.js"),
      import("../src/config/drizzle.js"),
      import("../src/db/schema.js"),
    ])) as unknown as [
      { default: express.Router },
      { db: typeof import("../src/config/drizzle.js").db },
      typeof import("../src/db/schema.js"),
    ];

    // Seed two shopA users inside shopA context (interceptor stamps SET LOCAL).
    await RequestContextStore.run(
      { channelSlug: "default-channel", locale: "en", shopId: "shopA" },
      async () => {
        for (const [id, email] of [
          [U1, "staff1@shopa.test"],
          [U2, "staff2@shopa.test"],
        ] as const) {
          await db
            .insert(schema.users)
            .values({ id, email, shopId: "shopA" })
            .onConflictDoNothing();
        }
      },
    );

    const instance = express();
    instance.use(express.json());
    instance.use((req, _res, next) => {
      (req as unknown as { user: object }).user = {
        userId: "platform-root",
        roles: ["admin"],
      };
      next();
    });
    instance.use("/shop-members", router);
    // Minimal ApiError-aware terminal handler (mirrors errorHandler shape).
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    instance.use((err: any, _req: never, res: never, _next: never) => {
      const r = res as unknown as {
        status: (c: number) => { json: (b: object) => void };
      };
      r.status(err?.statusCode ?? 500).json({ error: err?.message ?? "error" });
    });
    app = instance;
  });

  afterAll(async () => {
    if (app) {
      const { db } = await import("../src/config/drizzle.js");
      const schema = await import("../src/db/schema.js");
      const { eq } = await import("drizzle-orm");
      const { pool } = await import("../src/config/drizzle.js");
      await RequestContextStore.run(
        { channelSlug: "default-channel", locale: "en", shopId: "shopA" },
        async () => {
          await db.delete(schema.shopMembers).where(eq(schema.shopMembers.shopId, "shopA"));
          await db.delete(schema.users).where(eq(schema.users.shopId, "shopA"));
        },
      );
      await pool.end().catch(() => {});
    }
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  it("404s unknown shops (never silent fallback)", async () => {
    await request(app).get("/shop-members/ghost/members").expect(404);
  });

  it("full staff lifecycle with last-owner guard", async () => {
    // Empty at first
    const empty = await request(app).get("/shop-members/default/members").expect(200);
    expect(empty.body.success).toBe(true);

    // Bad role rejected
    await request(app)
      .post("/shop-members/default/members")
      .send({ userId: U1, role: "superroot" })
      .expect(400);

    // Unknown user rejected
    await request(app)
      .post("/shop-members/default/members")
      .send({ userId: "00000000-0000-0000-0000-0000000000ff", role: "staff" })
      .expect(404);

    // Wrong-shop user rejected: U1 lives in shopA, default sees nothing
    await request(app)
      .post("/shop-members/default/members")
      .send({ userId: U1, role: "staff" })
      .expect(404);

    // Correct shop: add + list + promote
    await request(app)
      .post("/shop-members/shopA/members")
      .send({ userId: U1, role: "manager" })
      .expect(201);
    const listed = await request(app).get("/shop-members/shopA/members").expect(200);
    expect(listed.body.members).toHaveLength(1);
    expect(listed.body.members[0]).toMatchObject({ userId: U1, role: "manager" });

    await request(app)
      .post("/shop-members/shopA/members")
      .send({ email: "staff1@shopa.test", role: "owner" })
      .expect(201);

    // Last owner cannot be removed
    await request(app).delete(`/shop-members/shopA/members/${U1}`).expect(400);

    // Second owner → removal allowed
    await request(app)
      .post("/shop-members/shopA/members")
      .send({ userId: U2, role: "owner" })
      .expect(201);
    await request(app).delete(`/shop-members/shopA/members/${U1}`).expect(200);
    const after = await request(app).get("/shop-members/shopA/members").expect(200);
    expect(after.body.members.map((m: { userId: string }) => m.userId)).toEqual([U2]);

    // Removing a non-member → 404
    await request(app)
      .delete(`/shop-members/shopA/members/${U1}`)
      .expect(404);
  });
});
