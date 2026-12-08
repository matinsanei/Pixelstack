// Route-module smoke test: importing a route file must not throw.
// Catches the Oct 2026 outage class — a handler referenced in a route but
// never imported (ReferenceError at boot; tsc skips .js files so only a
// runtime import sees it). If a route module gains heavy import-time side
// effects, mock them here instead of deleting this test.
import { describe, it, expect } from "vitest";

describe("route modules load", () => {
  it("auth.routes evaluates without ReferenceError", async () => {
    const mod = await import("../api/auth.routes.js");
    expect(mod.default).toBeDefined();
  });
});
