import express, { Request, Response, NextFunction } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../../config/drizzle.js";
import { hubApplications } from "../../db/schema.js";
import {
  approveApplication,
  failApplication,
} from "../../services/hub-provision.service.js";
import { BadRequestError, NotFoundError } from "../../utils/ApiError.js";
import { logger } from "../../utils/logger.js";

// Hub application review (platform-admin gated in app.ts).
// Approve is long-running (DNS + node ensure take minutes) → 202 + poll.

const router = express.Router();
const runs = new Map<string, Promise<unknown>>();

// GET / — all applications, newest first
router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const rows = await db
      .select()
      .from(hubApplications)
      .orderBy(desc(hubApplications.createdAt))
      .limit(200);
    return res.json({ success: true, applications: rows });
  } catch (error) {
    return next(error);
  }
});

// POST /:id/approve — run the DNS + node pipeline (202, background)
router.post("/:id/approve", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || "");
    const [app] = await db
      .select()
      .from(hubApplications)
      .where(eq(hubApplications.id, id))
      .limit(1);
    if (!app) throw new NotFoundError("Application not found.");
    if (app.status === "active") {
      return res.json({ success: true, application: app });
    }
    if (runs.has(id)) {
      return res.status(202).json({ success: true, id, status: app.status, note: "already in progress" });
    }
    const userId = (req.user as { userId?: string } | undefined)?.userId;
    const run = approveApplication(id, userId)
      .then((result) => {
        logger.info(`[Hub] Approved live: ${result.shopId} → ${result.address}`);
        return result;
      })
      .catch(async (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        await failApplication(id, message);
        logger.error(`[Hub] Approval failed for ${id}: ${message}`);
      })
      .finally(() => {
        runs.delete(id);
      });
    runs.set(id, run);
    return res.status(202).json({ success: true, id, status: "provisioning" });
  } catch (error) {
    return next(error);
  }
});

// POST /:id/reject { reason } — reject (terminal, requires reason)
router.post("/:id/reject", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params.id || "");
    const reason = String(req.body?.reason || "").trim().slice(0, 500);
    if (!reason) throw new BadRequestError("A rejection reason is required.");
    const [app] = await db
      .select()
      .from(hubApplications)
      .where(eq(hubApplications.id, id))
      .limit(1);
    if (!app) throw new NotFoundError("Application not found.");
    if (app.status === "active") {
      throw new BadRequestError("Shop is already live — suspend it instead of rejecting.");
    }
    if (runs.has(id)) {
      throw new BadRequestError("Provisioning in progress — wait for it to finish first.");
    }
    const userId = (req.user as { userId?: string } | undefined)?.userId;
    await db
      .update(hubApplications)
      .set({ status: "rejected", rejectReason: reason, decidedBy: userId ?? null, updatedAt: new Date() })
      .where(eq(hubApplications.id, id));
    logger.info(`[Hub] Application rejected: ${app.slug} (${reason})`);
    return res.json({ success: true, id, status: "rejected" });
  } catch (error) {
    return next(error);
  }
});

export default router;
