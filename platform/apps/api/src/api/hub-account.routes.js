// src/api/hub-account.routes.js
//
// Hub account APIs (Phase-1 multi-tenancy).
//
// The hub (artemify.cloud) is NOT a shop — it is the platform's own surface.
// Hub users live in the users table under the pseudo-tenant shop_id='hub',
// completely disjoint from every shop's customer base: the (shop_id, email)
// composite unique (migration 0027) guarantees a hub login never collides
// with, and never authenticates as, a shop account with the same email.
//
//   POST /api/hub/auth/send    { email }          → 6-digit email OTP (public)
//   POST /api/hub/auth/verify  { email, code }    → hub session (public)
//   GET  /api/hub/me                                 (hub token)
//   GET  /api/hub/my-applications                    (hub token)
//
// Token management: verify issues the standard pair with shop='hub' —
// httpOnly cookies (SameSite=lax is same-site for api.↔apex) PLUS the
// accessToken in the body for memory storage. The whole router re-scopes
// AsyncLocalStorage to 'hub' so authMiddleware's token↔request shop gate
// passes on the platform API host (context would otherwise be 'default').

import express from "express";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { hubApplications, shopMembers, users } from "../db/schema.js";
import { RequestContextStore } from "../core/request-context.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { ForbiddenError } from "../utils/ApiError.js";
import { RateLimiter } from "../middleware/rate-limiter.middleware.js";
import { storeCode, verifyCode } from "../services/codeManager.js";
import { otpSendCooldown, otpVerifyCooldown } from "../services/otp-cooldown.service.js";
import { sendNotificationEmail } from "../services/email.service.js";
import { createSessionAndSetCookie, getSessionInfo } from "./auth-controller/helpers.js";
import { validateEmail } from "./hub.routes.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

const HUB_SCOPE = "hub";
const HUB_URL = process.env.HUB_PUBLIC_URL || "https://artemify.cloud";

// Re-scope every request on this router to the hub tenant (see header).
router.use((req, _res, next) => {
  const current = RequestContextStore.get();
  if (current.shopId === HUB_SCOPE) return next();
  RequestContextStore.run({ ...current, shopId: HUB_SCOPE }, () => next());
});

// OTP sends: strict per-IP (abuse target), like /api/hub/apply.
const sendLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many code requests. Try again later.",
  keyGenerator: (req) => {
    const fwd = req.headers["x-forwarded-for"];
    const first = Array.isArray(fwd) ? fwd[0] : String(fwd || "").split(",")[0].trim();
    const ip = req.ip && req.ip !== "::1" && req.ip !== "127.0.0.1"
      ? req.ip
      : first || req.socket?.remoteAddress || "unknown";
    return `ratelimit:hub:auth:send:${ip}`;
  },
});

const ipOf = (req) => req.ip || req.socket?.remoteAddress || "unknown";

// Hub-only guard: the caller's token must belong to the hub tenant.
// (Platform admins manage applicants via /api/admin/hub-applications.)
function requireHubToken(req, _res, next) {
  const shop = req.user?.shop || "default";
  if (shop !== HUB_SCOPE) {
    return next(new ForbiddenError("This endpoint requires a hub session. Sign in on the hub first."));
  }
  return next();
}

// POST /api/hub/auth/send — request a login code.
router.post("/auth/send", sendLimiter.middleware(), async (req, res, next) => {
  try {
    const email = validateEmail(req.body?.email);
    const ip = ipOf(req);

    const cd = await otpSendCooldown.checkAndRecordAttempt(`${HUB_SCOPE}:${email}`, ip);
    if (!cd.allowed) {
      return res.status(429).json({ success: false, error: "Too many attempts. Try again later.", retryAfterSeconds: cd.retryAfterSeconds });
    }

    const code = await storeCode(email, HUB_SCOPE);
    try {
      await sendNotificationEmail(email, {
        subject: `Your Artemify sign-in code: ${code}`,
        title: "Your sign-in code",
        message:
          `Use this code to sign in to Artemify hub. It expires in 15 minutes.\n\n` +
          `کد ورود شما به هاب آرتمیفای. این کد تا ۱۵ دقیقه معتبر است.`,
        code,
        ctaText: "Back to sign-in / بازگشت به ورود",
        ctaUrl: `${HUB_URL}/login`,
        note: "If you did not request this, ignore this email. / اگر شما درخواست نداده‌اید، نادیده بگیرید.",
      });
    } catch (mailError) {
      // SMTP unconfigured/down → 503 (not silent success: the user would
      // wait for a code that never arrives). Code is NEVER returned.
      logger.error(`[HubAuth] OTP mail failed for ${email}:`, mailError?.message || mailError);
      return res.status(503).json({ success: false, error: "Email service is temporarily unavailable. Try again later." });
    }

    if (cd.retryAfterSeconds > 0) {
      res.set("Retry-After", String(cd.retryAfterSeconds));
    }
    return res.json({ success: true, retryAfterSeconds: cd.retryAfterSeconds });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/auth/verify — exchange the code for a hub session.
router.post("/auth/verify", sendLimiter.middleware(), async (req, res, next) => {
  try {
    const email = validateEmail(req.body?.email);
    const code = String(req.body?.code || "").trim();
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, error: "A 6-digit code is required." });
    }
    const ip = ipOf(req);

    const cd = await otpVerifyCooldown.checkAndRecordAttempt(`${HUB_SCOPE}:${email}`, ip);
    if (!cd.allowed) {
      return res.status(429).json({ success: false, error: "Too many attempts. Try again later.", retryAfterSeconds: cd.retryAfterSeconds });
    }

    const ok = await verifyCode(email, code, HUB_SCOPE);
    if (!ok) {
      return res.status(401).json({ success: false, error: "Invalid or expired code." });
    }

    // Find-or-create the HUB account row (shop_id='hub' — disjoint from all
    // shops by the composite unique). No password: email-OTP is the method.
    let [row] = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.shopId, HUB_SCOPE)))
      .limit(1);
    if (!row) {
      const [inserted] = await db
        .insert(users)
        .values({ email, isActive: true, isVerified: true, role: "customer", metadata: {}, shopId: HUB_SCOPE })
        .returning();
      row = inserted;
      logger.info(`[HubAuth] Hub account created: ${email}`);
    }
    if (!row) {
      return next(new Error("Failed to create hub account."));
    }
    if (row.isActive === false) {
      return res.status(403).json({ success: false, error: "This account is disabled." });
    }

    const sessionInfo = getSessionInfo(req);
    const deviceId = req.body?.deviceId || req.headers["x-device-id"] || null;
    // ALS is already 'hub' (router middleware) → session row stamped 'hub',
    // token pair carries shop='hub'.
    const { accessToken } = await createSessionAndSetCookie(
      res,
      { id: row.id, roles: ["customer"] },
      sessionInfo,
      deviceId,
      "hub-email-otp",
    );

    logger.info(`[HubAuth] Hub sign-in: ${email}`);
    return res.json({
      success: true,
      accessToken,
      user: { id: row.id, email: row.email, firstName: row.firstName, lastName: row.lastName },
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/me — hub profile + shops the user staffs.
router.get("/me", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const [row] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!row) {
      return res.status(404).json({ success: false, error: "Account not found." });
    }
    const staffOf = await db
      .select({ shopId: shopMembers.shopId, role: shopMembers.role })
      .from(shopMembers)
      .where(eq(shopMembers.userId, userId));
    return res.json({
      success: true,
      user: { id: row.id, email: row.email, firstName: row.firstName, lastName: row.lastName },
      staffOf,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/my-applications — the caller's own shop applications.
router.get("/my-applications", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const [row] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (!row?.email) {
      return res.json({ success: true, applications: [] });
    }
    const applications = await db
      .select({
        id: hubApplications.id,
        slug: hubApplications.slug,
        name: hubApplications.name,
        domain: hubApplications.domain,
        assignedSubdomain: hubApplications.assignedSubdomain,
        planSlug: hubApplications.planSlug,
        status: hubApplications.status,
        rejectReason: hubApplications.rejectReason,
        lastError: hubApplications.lastError,
        createdAt: hubApplications.createdAt,
        updatedAt: hubApplications.updatedAt,
      })
      .from(hubApplications)
      .where(eq(hubApplications.contactEmail, row.email))
      .orderBy(desc(hubApplications.createdAt))
      .limit(100);
    return res.json({ success: true, applications });
  } catch (error) {
    return next(error);
  }
});

export default router;
