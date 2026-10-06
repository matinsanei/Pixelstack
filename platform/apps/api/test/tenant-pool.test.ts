// Phase-1 multi-tenancy: tenant-pool interceptor state machine.
// No live DB needed — fake pool/client records the exact query sequence.

import { describe, it, expect } from "vitest";
import {
  wrapPoolWithTenant,
  sanitizeShopId,
} from "../src/db/tenant-pool.js";
import { RequestContextStore } from "../src/core/request-context.js";

interface FakeClient {
  log: string[];
  failOn: string | null;
  query: (...args: unknown[]) => Promise<unknown>;
  release: (...args: unknown[]) => void;
  released: boolean;
}

function makeClient(): FakeClient {
  const client = {
    log: [],
    failOn: null,
    released: false,
    query: async (...args: unknown[]) => {
      const text =
        typeof args[0] === "string" ? args[0] : JSON.stringify(args[0]);
      (client as FakeClient).log.push(text);
      if ((client as FakeClient).failOn !== null && text.includes((client as FakeClient).failOn as string)) {
        throw new Error(`boom: ${text}`);
      }
      return { rows: [] };
    },
    release: (..._args: unknown[]) => {
      (client as FakeClient).released = true;
    },
  } as unknown as FakeClient;
  return client;
}

function makePool(client: FakeClient) {
  return {
    connect: async () => client,
  };
}

const CTX = { channelSlug: "default-channel", locale: "en", shopId: "shopA" };

describe("sanitizeShopId", () => {
  it("strips SQL injection characters", () => {
    expect(sanitizeShopId("a'; DROP TABLE users; --")).toBe(
      "aDROPTABLEusers--",
    );
    expect(sanitizeShopId("x'; DROP TABLE users; --")).not.toContain("'");
    expect(sanitizeShopId("x'; DROP TABLE users; --")).not.toContain(" ");
  });
  it("falls back to default on empty/garbage", () => {
    expect(sanitizeShopId("")).toBe("default");
    expect(sanitizeShopId(undefined)).toBe("default");
    expect(sanitizeShopId("!!!")).toBe("default");
  });
  it("keeps valid slugs intact", () => {
    expect(sanitizeShopId("shop-1_ABC")).toBe("shop-1_ABC");
  });
});

describe("wrapPoolWithTenant", () => {
  it("wraps a plain query in BEGIN; SET LOCAL; query; COMMIT", async () => {
    const client = makeClient();
    const pool = wrapPoolWithTenant(makePool(client) as never) as unknown as {
      connect: () => Promise<FakeClient>;
    };
    const checked = await pool.connect();
    await RequestContextStore.run(CTX, () =>
      checked.query("SELECT * FROM orders"),
    );
    expect(client.log).toEqual([
      "BEGIN",
      "SET LOCAL app.current_shop = 'shopA'",
      "SELECT * FROM orders",
      "COMMIT",
    ]);
  });

  it("does not double-wrap explicit transactions (no early COMMIT)", async () => {
    const client = makeClient();
    const pool = wrapPoolWithTenant(makePool(client) as never) as unknown as {
      connect: () => Promise<FakeClient>;
    };
    const checked = await pool.connect();
    await RequestContextStore.run(CTX, async () => {
      await checked.query("BEGIN");
      await checked.query("SELECT * FROM orders FOR UPDATE");
      await checked.query("UPDATE orders SET status='paid'");
      await checked.query("COMMIT");
    });
    const begins = client.log.filter((q) => q === "BEGIN").length;
    const commits = client.log.filter((q) => q === "COMMIT").length;
    expect(begins).toBe(1);
    expect(commits).toBe(1);
    // SET LOCAL re-issued inside the txn (savepoint-safe)
    expect(
      client.log.filter((q) => q.startsWith("SET LOCAL")).length,
    ).toBe(2);
  });

  it("rolls back the auto-transaction on query failure", async () => {
    const client = makeClient();
    client.failOn = "SELECT * FROM orders";
    const pool = wrapPoolWithTenant(makePool(client) as never) as unknown as {
      connect: () => Promise<FakeClient>;
    };
    const checked = await pool.connect();
    await expect(
      RequestContextStore.run(CTX, () =>
        checked.query("SELECT * FROM orders"),
      ),
    ).rejects.toThrow("boom");
    expect(client.log).toEqual([
      "BEGIN",
      "SET LOCAL app.current_shop = 'shopA'",
      "SELECT * FROM orders",
      "ROLLBACK",
    ]);
  });

  it("passes session commands through untouched (no SET LOCAL outside txn)", async () => {
    const client = makeClient();
    const pool = wrapPoolWithTenant(makePool(client) as never) as unknown as {
      connect: () => Promise<FakeClient>;
    };
    const checked = await pool.connect();
    await RequestContextStore.run(CTX, () =>
      checked.query("SET statement_timeout = 30000"),
    );
    expect(client.log).toEqual(["SET statement_timeout = 30000"]);
  });

  it("resets transaction state on release (no cross-checkout poisoning)", async () => {
    const client = makeClient();
    const pool = wrapPoolWithTenant(makePool(client) as never) as unknown as {
      connect: () => Promise<FakeClient>;
    };
    const checked = await pool.connect();
    await RequestContextStore.run(CTX, () => checked.query("BEGIN"));
    checked.release();
    client.log.length = 0;
    const checked2 = await pool.connect();
    await RequestContextStore.run(CTX, () =>
      checked2.query("SELECT 1"),
    );
    expect(client.log[0]).toBe("BEGIN"); // fresh auto-txn, not "inside" the leaked one
  });
});
