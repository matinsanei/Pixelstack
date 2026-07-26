import { Router, Request, Response } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { adminAuthMiddleware } from "../middlewares/adminAuth.middleware.js";
import { getReconciliationReport } from "../services/payment/reconciliation.service.js";
import { getCircuitBreakerStatus } from "../services/payment/saleor-client.js";
import { logger } from "../utils/logger.js";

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
      const report = await getReconciliationReport();
      const circuitBreaker = getCircuitBreakerStatus();

      res.json({
        success: true,
        data: {
          stuckOrders: report.stuckCount,
          deadLetterCount: report.deadLetterCount,
          stuckOrderDetails: report.stuckOrders.map((o) => ({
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

      const stuck = await findStuckOrders();
      const order = stuck.find((o) => o.orderId === orderId);

      if (!order) {
        res.status(404).json({ error: "Order not found in stuck orders list" });
        return;
      }

      const success = await reconcileOrder(order);

      res.json({
        success,
        message: success
          ? `Order ${order.orderNumber} reconciled successfully`
          : `Order ${order.orderNumber} reconciliation failed — check logs`,
      });
    } catch (error: any) {
      logger.error("[Reconciliation] Manual retry error:", error);
      res.status(500).json({ error: "Reconciliation retry failed" });
    }
  },
);

export default router;
