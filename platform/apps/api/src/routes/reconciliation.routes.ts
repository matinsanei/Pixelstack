import { Router, Request, Response } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { adminAuthMiddleware } from "../middlewares/adminAuth.middleware.js";
import { getReconciliationReport } from "../services/payment/reconciliation.service.js";
import { getCircuitBreakerStatus } from "../services/payment/saleor-client.js";
import { runAsShop, allShopIds } from "../core/tenant-scope.js";
import { logger } from "../utils/logger.js";

// Phase-1 multi-tenancy: the on-demand dashboard/retry used to run in the
// caller's (default) context, so non-default shops were invisible. Both
// endpoints now fan out across ALL known shops and tag every stuck order
// with its shopId. (The cron already did runAcrossShops — this aligns the
// manual surface with it.)

const router = Router();

/**
 * GET /internal/reconciliation — Reconciliation status dashboard
 * Admin-only. Shows stuck orders, dead letter queue, circuit breaker status.
 */
router.get(
  "/",
  authMiddleware,
  adminAuthMiddleware,
  async (_req: Request, res: Response) => {
    try {
      const perShop: Array<{ shopId: string; report: Awaited<ReturnType<typeof getReconciliationReport>> }> = [];
      for (const shopId of allShopIds()) {
        perShop.push({ shopId, report: await runAsShop(shopId, () => getReconciliationReport()) });
      }
      const stuckCount = perShop.reduce((n, s) => n + s.report.stuckCount, 0);
      const deadLetterCount = perShop.reduce((n, s) => n + s.report.deadLetterCount, 0);
      const circuitBreaker = getCircuitBreakerStatus();

      res.json({
        success: true,
        data: {
          stuckOrders: stuckCount,
          deadLetterCount,
          stuckOrderDetails: perShop.flatMap(({ shopId, report }) =>
            report.stuckOrders.map((o) => ({
              shopId,
              orderId: o.orderId,
              orderNumber: o.orderNumber,
              totalAmount: o.totalAmount,
              paidAt: o.createdAt ? o.createdAt.toISOString() : null,
              retryCount: o.retryCount,
              ageMinutes: o.createdAt
                ? Math.round(
                    (Date.now() - new Date(o.createdAt).getTime()) / 60000,
                  )
                : null,
            })),
          ),
          circuitBreaker: {
            isOpen: circuitBreaker.isOpen,
            consecutiveFailures: circuitBreaker.consecutiveFailures,
            lastFailureTime: circuitBreaker.lastFailureTime
              ? new Date(circuitBreaker.lastFailureTime).toISOString()
              : null,
          },
          checkedAt: new Date().toISOString(),
        },
      });
    } catch (error: any) {
      logger.error("[Reconciliation] Dashboard error:", error);
      res.status(500).json({ error: "Failed to fetch reconciliation status" });
    }
  },
);

/**
 * POST /internal/reconciliation/retry/:orderId — Manually retry a stuck order
 * Admin-only.
 */
router.post(
  "/retry/:orderId",
  authMiddleware,
  adminAuthMiddleware,
  async (req: Request, res: Response) => {
    try {
      const { orderId } = req.params;
      const { findStuckOrders, reconcileOrder } =
        await import("../services/payment/reconciliation.service.js");

      // Fan out: the stuck order may belong to any shop — reconcile it in
      // its own shop context (Saleor engine, channel, secrets).
      let found: { shopId: string; order: Awaited<ReturnType<typeof findStuckOrders>>[number] } | null = null;
      for (const shopId of allShopIds()) {
        const stuck = await runAsShop(shopId, () => findStuckOrders());
        const order = stuck.find((o) => o.orderId === orderId);
        if (order) {
          found = { shopId, order };
          break;
        }
      }

      if (!found) {
        res.status(404).json({ error: "Order not found in stuck orders list" });
        return;
      }

      const success = await runAsShop(found.shopId, () => reconcileOrder(found!.order));

      res.json({
        success,
        shopId: found.shopId,
        message: success
          ? `Order ${found.order.orderNumber} reconciled successfully`
          : `Order ${found.order.orderNumber} reconciliation failed — check logs`,
      });
    } catch (error: any) {
      logger.error("[Reconciliation] Manual retry error:", error);
      res.status(500).json({ error: "Reconciliation retry failed" });
    }
  },
);

export default router;
