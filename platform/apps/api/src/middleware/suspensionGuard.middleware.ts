// src/middleware/suspensionGuard.middleware.ts
//
// Enforcement for shop suspension (hub moderation kill-switch).
// Runs AFTER request-context (needs the resolved shopId): when the shop's
// hub_applications row is suspended=true, shop traffic gets 403.
//
// Skipped for: hub/platform-admin paths, health, missing rows (legacy
// 'default' shop without an application row stays live), platform admins
// (they must always reach in to investigate), and non-shop contexts.
// Lookups are cached 30s in-process (suspend takes effect ≤30s).

import { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { hubApplications } from "../db/schema.js";
import { RequestContextStore } from "../core/request-context.js";
import { isPlatformAdmin } from "../middlewares/shopAdmin.middleware.js";

const SKIP_PREFIXES = [
  "/api/hub",
  "/api/admin",
  "/api/shop-admin",
  "/api/auth",
  "/api/system",
  "/health",
  "/api/reconciliation",
  "/api/docker",
  "/api/cache",
  "/api/db",
  "/api/circuit-breakers",
];

const cache = new Map<string, { suspended: boolean; at: number }>();
const TTL_MS = 30_000;

async function isSuspended(slug: string): Promise<boolean> {
  const hit = cache.get(slug);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.suspended;
  let suspended = false;
  try {
    const rows = await db
      .select({ suspended: hubApplications.suspended })
      .from(hubApplications)
      .where(eq(hubApplications.slug, slug))
      .limit(1);
    suspended = rows[0]?.suspended === true;
  } catch {
    suspended = false; // fail-open on DB trouble (moderation must not take down the platform)
  }
  cache.set(slug, { suspended, at: Date.now() });
  return suspended;
}

export function suspensionGuard() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const path = req.path || "";
      if (SKIP_PREFIXES.some((p) => path === p || path.startsWith(p + "/") || path.startsWith(p))) {
        return next();
      }
      if (isPlatformAdmin(req)) return next();
      let shopId = "";
      try {
        shopId = (RequestContextStore.get()?.shopId || "").trim().toLowerCase();
      } catch {
        return next();
      }
      if (!shopId || shopId === "hub" || shopId === "default") return next();
      if (await isSuspended(shopId)) {
        return res.status(403).json({
          success: false,
          error: "This shop is suspended. Contact support.",
          code: "SHOP_SUSPENDED",
        });
      }
      return next();
    } catch {
      return next();
    }
  };
}

/** Test hook: drop the cache (suspend takes effect immediately). */
export function clearSuspensionCache(slug?: string) {
  if (slug) cache.delete(slug);
  else cache.clear();
}
