import { RequestContextStore } from "./request-context.js";
import { getShop, listShops } from "../config/shops.js";

/**
 * Phase-1 multi-tenancy: run background work AS a specific shop.
 *
 * HTTP requests get their tenant from requestContextMiddleware, but crons,
 * workers and webhooks run OUTSIDE any request — AsyncLocalStorage falls
 * back to 'default' and (worse) the channel stays the default channel too.
 * After the runtime-DB-user switch (app_user + FORCE RLS), any query
 * without an explicit shop context sees ZERO rows — background jobs would
 * silently stop working. Every background entry point MUST establish its
 * shop with this helper (or an equivalent), and multi-shop jobs MUST loop
 * over allShopIds().
 *
 * Sets both shopId AND the shop's channelSlug (reconciliation, enrichment
 * and Saleor calls resolve the channel from context).
 */
export function runAsShop<T>(shopId: string, fn: () => T): T {
  const shop = getShop(shopId);
  const current = RequestContextStore.get();
  return RequestContextStore.run(
    {
      channelSlug: shop?.channelSlug || current.channelSlug,
      locale: current.locale,
      shopId,
    },
    fn,
  );
}

/** All known shop ids (single-shop deployments → ['default']). */
export function allShopIds(): string[] {
  return listShops().map((s) => s.id);
}

/**
 * Run fn once per shop, sequentially. Sequential (not parallel) by design:
 * payment reconciliation holds a global cron lock and must never overlap
 * with itself; per-shop parallelism is a Phase-2 optimization.
 */
export async function runAcrossShops(
  fn: (shopId: string) => Promise<void>,
): Promise<void> {
  for (const shopId of allShopIds()) {
    await runAsShop(shopId, () => fn(shopId));
  }
}
