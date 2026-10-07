import { Router, Request, Response, NextFunction } from "express";
import {
  bindShopParam,
  isPlatformAdmin,
} from "../../middlewares/shopAdmin.middleware.js";
import { RequestContextStore } from "../../core/request-context.js";
import {
  deleteSecret,
  listSecrets,
  revealSecret,
  rotateMasterKey,
  setSecret,
} from "../../services/shop-secrets.service.js";
import { isShopOwnerOrAdmin } from "../../services/shop-recovery.service.js";
import { ForbiddenError } from "../../utils/ApiError.js";
import { logger } from "../../utils/logger.js";

const router = Router();

/**
 * Shop secrets (hub secrets manager) — mounted at /api/shop-admin/secrets
 * (auth + shopAdminMiddleware in app.ts).
 *
 * LIST reveals key NAMES only. Values leave the vault exclusively through
 * reveal() (audited). Writes/reveals require owner|admin of the shop
 * (managers operate the shop but must never see keys); platform admins
 * pass with ?shop=<id>. The request is re-scoped to the bound shop so RLS
 * and shop-aware services agree with the vault.
 */

function boundShop(req: Request): string {
  const q = typeof req.query.shop === "string" ? req.query.shop : undefined;
  // Throws 403 for non-platform callers addressing another shop.
  return bindShopParam(req, q) ?? "default";
}

router.use((req: Request, _res: Response, next: NextFunction) => {
  try {
    const shop = boundShop(req);
    const current = RequestContextStore.get();
    if (current.shopId === shop) return next();
    RequestContextStore.run({ ...current, shopId: shop }, () => next());
  } catch (error) {
    return next(error);
  }
});

async function requireKeyAccess(req: Request): Promise<{ shop: string; userId: string }> {
  const shop = boundShop(req);
  const userId = (req.user as { userId?: string } | undefined)?.userId;
  if (!userId) throw new ForbiddenError("Authentication required.");
  if (isPlatformAdmin(req)) return { shop, userId };
  if (!(await isShopOwnerOrAdmin(userId, shop))) {
    throw new ForbiddenError("Secrets require shop owner or admin role.");
  }
  return { shop, userId };
}

// GET / — key names, versions, timestamps. No values. Ever.
router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shop = boundShop(req);
    return res.json({ success: true, shopId: shop, secrets: await listSecrets(shop) });
  } catch (error) {
    return next(error);
  }
});

// GET /:key/reveal — the ONE place values exit (audited).
router.get("/:key/reveal", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { shop, userId } = await requireKeyAccess(req);
    const value = await revealSecret(shop, String(req.params.key), userId);
    return res.json({ success: true, key: String(req.params.key), value });
  } catch (error: any) {
    logger.warn(`[Secrets] reveal denied: ${error?.message || error}`);
    return next(error);
  }
});

// PUT / { key, value } — create or rotate one secret.
router.put("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { shop, userId } = await requireKeyAccess(req);
    const result = await setSecret(shop, req.body?.key, req.body?.value, userId);
    return res.json({ success: true, shopId: shop, ...result });
  } catch (error) {
    return next(error);
  }
});

// DELETE /:key
router.delete("/:key", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { shop, userId } = await requireKeyAccess(req);
    await deleteSecret(shop, String(req.params.key), userId);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

// POST /rotate-master { oldKey, newKey } — platform ONLY. Re-encrypts all rows.
router.post("/rotate-master", async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!isPlatformAdmin(req)) throw new ForbiddenError("Platform admin only.");
    const userId = (req.user as { userId?: string } | undefined)?.userId ?? null;
    const result = await rotateMasterKey(req.body?.oldKey, req.body?.newKey, userId);
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

export default router;
