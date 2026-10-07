import express, { Request, Response, NextFunction } from "express";
import { and, eq, desc } from "drizzle-orm";
import { db } from "../../config/drizzle.js";
import { hubApplications, shopMembers, users } from "../../db/schema.js";
import {
  approveApplication,
  failApplication,
} from "../../services/hub-provision.service.js";
import { notifyApplicationDecided } from "../../services/hub-notify.service.js";
import { BadRequestError, NotFoundError } from "../../utils/ApiError.js";
import { logger } from "../../utils/logger.js";

/**
 * When the applicant already has a hub account (same contact email), grant
 * them OWNER of the new shop — this is what lets them sign in as shop admin
 * (POST /api/auth/shop/login) the moment the shop goes live. Best-effort:
 * failures are logged, never fail the approval.
 */
async function grantOwnerIfHubUser(slug: string, contactEmail: string): Promise<void> {
  try {
    const [hubUser] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, contactEmail.toLowerCase()), eq(users.shopId, "hub")))
      .limit(1);
    if (!hubUser) {
      logger.info(`[Hub] No hub account for ${contactEmail} — owner grant skipped (they can sign up, then be added).`);
      return;
    }
    await db
      .insert(shopMembers)
      .values({ userId: hubUser.id, shopId: slug, role: "owner" })
      .onConflictDoNothing();
    logger.info(`[Hub] Granted owner of '${slug}' to hub user ${hubUser.id}`);
  } catch (error: any) {
    logger.warn(`[Hub] Owner grant failed for '${slug}': ${error?.message || error}`);
  }
}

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
    const contactEmail = app.contactEmail;
    const appName = app.name;
    const run = approveApplication(id, userId)
      .then(async (result) => {
        logger.info(`[Hub] Approved live: ${result.shopId} → ${result.address}`);
        // Shop is live: hand ownership to the applicant + tell them.
        await grantOwnerIfHubUser(result.shopId, contactEmail);
        await notifyApplicationDecided({
          to: contactEmail,
          slug: result.shopId,
          name: appName,
          address: result.address,
          status: "active",
        });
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
    await notifyApplicationDecided({
      to: app.contactEmail,
      slug: app.slug,
      name: app.name,
      reason,
      status: "rejected",
    });
    return res.json({ success: true, id, status: "rejected" });
  } catch (error) {
    return next(error);
  }
});

export default router;
