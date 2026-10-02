/**
 * Cache Purge Controller
 *
 * POST /api/cache/purge
 * Body (optional): { "slug": "homepage" }
 *
 * Clears every caching layer in order:
 *   1. L1 in-process LRU cache (multi-tier-cache.service)
 *   2. L2 Redis layout keys (layout.service + multi-tier cache middleware keys)
 *   3. Next.js ISR cache (via /api/revalidate on web-frontend)
 *   4. Varnish full-page cache (PURGE + BAN)
 *
 * This endpoint is internal — mount it under a path protected by
 * adminAuthMiddleware (or at minimum keep it off the public internet).
 */

import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger.js";
import { multiTierInvalidate } from "../services/multi-tier-cache.service.js";
import { clearLayoutCache } from "../services/layout.service.js";
import { clearCategoryCache } from "../services/category-tree.service.js";
import { cmsConfig } from "../config/shop-settings.js";

const NEXTJS_URL =
  process.env.NEXTJS_INTERNAL_URL || "http://web-frontend:3000";
// Fleet: revalidate secret is per-shop (CMS/ISR per seller).
const shopRevalidateSecret = () =>
  cmsConfig().revalidateSecret || process.env.REVALIDATE_SECRET || "";
const VARNISH_URL = process.env.VARNISH_INTERNAL_URL || "http://varnish:80";
const PURGE_TIMEOUT_MS = 5000;

// ── helpers ──────────────────────────────────────────────────────────────────

// Internal cache-invalidation fetches are best-effort — a hung Next.js/Varnish
// must never block the admin purge request, so hard 5s timeout + abort.
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = PURGE_TIMEOUT_MS,
): Promise<Awaited<ReturnType<typeof fetch>>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function revalidateNextjs(path: string): Promise<void> {
  const REVALIDATE_SECRET = shopRevalidateSecret();
  if (!REVALIDATE_SECRET) {
    logger.warn(
      "[CACHE PURGE] REVALIDATE_SECRET not set — skipping Next.js revalidation",
    );
    return;
  }
  const url = `${NEXTJS_URL}/api/revalidate?secret=${REVALIDATE_SECRET}&path=${encodeURIComponent(path)}`;
  const res = await fetchWithTimeout(url, { method: "POST" });
  if (!res.ok) {
    logger.warn(
      `[CACHE PURGE] Next.js revalidate responded ${res.status} for path: ${path}`,
    );
  } else {
    logger.info(`[CACHE PURGE] Next.js ISR invalidated: ${path}`);
  }
}

async function purgeVarnish(url: string): Promise<void> {
  const res = await fetchWithTimeout(`${VARNISH_URL}${url}`, { method: "PURGE" });
  logger.info(`[CACHE PURGE] Varnish PURGE ${url} → ${res.status}`);
}

async function banVarnish(pattern: string): Promise<void> {
  const res = await fetchWithTimeout(VARNISH_URL, {
    method: "BAN",
    headers: { "X-Ban-Pattern": pattern },
  });
  logger.info(`[CACHE PURGE] Varnish BAN pattern=${pattern} → ${res.status}`);
}

// ── controller ───────────────────────────────────────────────────────────────

export const purgeCache = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const slug: string | undefined = req.body?.slug;

  try {
    const results: Record<string, string> = {};

    // 1. L1 + L2 via multi-tier middleware keys  (e.g. layout:page:/homepage)
    const pattern = slug ? `layout:*${slug}*` : "layout:*";
    const invalidated = await multiTierInvalidate(pattern);
    results.multiTierCache = `${invalidated} keys deleted`;

    // 2. Direct Redis keys written by layout.service.js  (layout:base:*, etc.)
    await clearLayoutCache(slug);
    results.layoutServiceCache = "cleared";

    // 2b. Category-tree keys (category:tree:*) — real Strapi categories.
    await clearCategoryCache(slug);
    results.categoryTreeCache = "cleared";

    // 3. Next.js ISR invalidation
    const pathsToRevalidate = slug ? [`/${slug}`, "/"] : ["/"];
    const nextjsErrors: string[] = [];
    await Promise.allSettled(
      pathsToRevalidate.map((p) =>
        revalidateNextjs(p).catch((e) =>
          nextjsErrors.push(`${p}: ${e.message}`),
        ),
      ),
    );
    results.nextjsISR =
      nextjsErrors.length === 0
        ? `revalidated: ${pathsToRevalidate.join(", ")}`
        : `partial errors: ${nextjsErrors.join("; ")}`;

    // 4. Varnish — PURGE specific pages + BAN _next/data pattern
    const varnishErrors: string[] = [];
    const pagesToPurge = slug ? [`/${slug}`, "/"] : ["/"];
    await Promise.allSettled([
      ...pagesToPurge.map((p) =>
        purgeVarnish(p).catch((e) =>
          varnishErrors.push(`PURGE ${p}: ${e.message}`),
        ),
      ),
      banVarnish("^/_next/data/").catch((e) =>
        varnishErrors.push(`BAN _next/data: ${e.message}`),
      ),
    ]);
    results.varnish =
      varnishErrors.length === 0
        ? "purged + banned _next/data"
        : `partial errors: ${varnishErrors.join("; ")}`;

    logger.info("[CACHE PURGE] Complete", { slug: slug ?? "all", results });
    res.status(200).json({ success: true, slug: slug ?? "all", results });
  } catch (err: any) {
    logger.error("[CACHE PURGE] Fatal error", { error: err.message });
    next(err);
  }
};
