import express, { Request, Response, NextFunction } from "express";
import { db } from "../../config/drizzle.js";
import { saleorNodes } from "../../db/schema.js";
import {
  ensureSaleorNode,
  stopSaleorNode,
  saleorNodeStatus,
  sanitizeShopHandle,
} from "../../services/saleor-supervisor.service.js";
import { getShop } from "../../config/shops.js";
import { BadRequestError, NotFoundError } from "../../utils/ApiError.js";
import { logger } from "../../utils/logger.js";

// Mini-K8s control plane: provision / inspect / stop per-shop Saleor nodes.
// Mounted under /api/admin (platform-admin gated in app.ts).
// Provisioning takes minutes (DB + migrations + health gate) → POST ensure
// returns 202 immediately; poll GET /:shopId for provisioning → active.

const router = express.Router();
const runs = new Map<string, Promise<unknown>>();

function requireKnownShop(req: Request): string {
  const raw = String(req.params.shopId || "").trim();
  const shop = getShop(raw);
  if (!shop) throw new NotFoundError(`Unknown shop '${raw || "?"}' (register it in SHOPS_JSON first).`);
  return shop.id;
}

// GET / — all registered nodes (registry only, no Docker calls)
router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await db.select().from(saleorNodes);
    return res.json({ success: true, nodes: rows });
  } catch (error) {
    return next(error);
  }
});

// GET /:shopId — registry + live container + health
router.get("/:shopId", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shopId = requireKnownShop(req);
    return res.json({ success: true, node: await saleorNodeStatus(shopId) });
  } catch (error) {
    return next(error);
  }
});

// POST /:shopId/ensure — provision + start (202, background)
router.post("/:shopId/ensure", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shopId = requireKnownShop(req);
    sanitizeShopHandle(shopId);
    if (runs.has(shopId)) {
      return res.status(202).json({ success: true, shopId, status: "provisioning", note: "already in progress" });
    }
    const run = ensureSaleorNode(shopId)
      .then((result) => {
        logger.info(`[SupervisorAPI] Node ready: ${shopId}`);
        return result;
      })
      .catch((error: unknown) => {
        logger.error(`[SupervisorAPI] Node failed: ${shopId}: ${error instanceof Error ? error.message : String(error)}`);
      })
      .finally(() => {
        runs.delete(shopId);
      });
    runs.set(shopId, run);
    return res.status(202).json({ success: true, shopId, status: "provisioning" });
  } catch (error) {
    return next(error);
  }
});

// POST /:shopId/stop — stop worker, keep database (synchronous, fast)
router.post("/:shopId/stop", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shopId = requireKnownShop(req);
    if (runs.has(shopId)) {
      throw new BadRequestError(`Provisioning in progress for '${shopId}' — wait for it to finish first.`);
    }
    await stopSaleorNode(shopId);
    return res.json({ success: true, shopId, status: "stopped" });
  } catch (error) {
    return next(error);
  }
});

export default router;
