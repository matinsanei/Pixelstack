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
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { hubApplications, mediaAssets, shopMembers, users } from "../db/schema.js";
import { RequestContextStore } from "../core/request-context.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { ForbiddenError } from "../utils/ApiError.js";
import { RateLimiter } from "../middleware/rate-limiter.middleware.js";
import { storeCode, verifyCode } from "../services/codeManager.js";
import { otpSendCooldown, otpVerifyCooldown } from "../services/otp-cooldown.service.js";
import { sendNotificationEmail } from "../services/email.service.js";
import { createSessionAndSetCookie, getSessionInfo } from "./auth-controller/helpers.js";
import { validateEmail } from "./hub.routes.js";
import { getEvents } from "../services/provision-engine.service.js";
import { saleorNodes } from "../db/schema.js";
import {
  deleteSecret,
  listSecrets,
  revealSecret,
  setSecret,
} from "../services/shop-secrets.service.js";
import {
  formatBytes,
  mediaQuotaBytes,
  mediaUsageBytes,
  ownerEmailsOfShop,
  shopsOfEmail,
} from "../services/media-store.service.js";
import {
  createFirstUser,
  isShopOwnerOrAdmin,
  issueRecoveryToken,
  redeemRecoveryToken,
} from "../services/shop-recovery.service.js";
import {
  ensureCmsLogin,
  payloadUserExists,
  setCmsPassword,
} from "../services/cms-access.service.js";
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

// ---- helpers: caller owns the application (email match + slug match) ----

async function ownApplication(userId, slugOrId) {
  const [me] = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!me?.email) return null;
  const rows = await db
    .select()
    .from(hubApplications)
    .where(eq(hubApplications.contactEmail, me.email));
  const found = rows.find((a) => a.slug === slugOrId || a.id === slugOrId);
  if (!found || found.status === "rejected") return null;
  return { app: found, email: me.email };
}

// PATCH /api/hub/my-applications/:id/requirements — wizard answers.
// Only while pending (sizing review happens before provisioning starts).
router.patch("/my-applications/:id/requirements", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const id = String(req.params.id || "");
    const owned = await ownApplication(userId, id);
    if (!owned) return res.status(404).json({ success: false, error: "Application not found." });
    // Auto-provision starts instantly, so the apply page submits answers
    // right after creating: allow while pending OR provisioning (answers
    // arriving after the precheck step only inform the operator, not sizing).
    if (!["pending", "provisioning"].includes(owned.app.status)) {
      return res.status(409).json({ success: false, error: "Requirements lock once the shop is live." });
    }
    const patch = {};
    if (req.body?.kind !== undefined) {
      const kind = String(req.body.kind || "").trim().toLowerCase();
      if (!["shop", "pages"].includes(kind)) {
        return res.status(400).json({ success: false, error: "kind must be 'shop' or 'pages'." });
      }
      patch.kind = kind;
    }
    if (req.body?.requirements !== undefined) {
      if (typeof req.body.requirements !== "object" || req.body.requirements === null) {
        return res.status(400).json({ success: false, error: "requirements must be an object." });
      }
      patch.requirements = req.body.requirements;
    }
    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ success: false, error: "Nothing to update." });
    }
    await db.update(hubApplications).set(patch).where(eq(hubApplications.id, owned.app.id));
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/shops/:slug/first-user { password } — create the shop-local
// owner account from the hub page. The hub row can never log into the shop
// (per-shop isolation), so this step is what makes the owner grant usable.
router.post("/shops/:slug/first-user", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const owned = await ownApplication(userId, slug);
    if (!owned) return res.status(404).json({ success: false, error: "Application not found." });
    const result = await createFirstUser(slug, owned.email, req.body?.password);
    return res.json({ success: true, ...result });
  } catch (error) {
    const msg = error?.message || "Failed to create shop account.";
    const code = /password|email/i.test(msg) ? 400 : 500;
    return res.status(code).json({ success: false, error: msg });
  }
});

// POST /api/hub/shops/:slug/recovery/issue { userId? } — owner-only,
// returns the token ONCE (shown to copy, never stored). Empty userId means
// "myself": resolves the caller's shop-local row by hub email (the common
// case — recovering your own shop access).
router.post("/shops/:slug/recovery/issue", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    let target = String(req.body?.userId || "").trim();
    if (!target) {
      const [me] = await db
        .select({ email: users.email })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!me?.email) return res.status(400).json({ success: false, error: "Account email unknown." });
      const [local] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.email, me.email), eq(users.shopId, slug)))
        .limit(1);
      if (!local) {
        return res.status(404).json({ success: false, error: "No shop account for your email yet — create the owner first." });
      }
      target = local.id;
    }
    const issued = await issueRecoveryToken(slug, target);
    return res.json({ success: true, ...issued, warning: "Copy now — it is never shown again." });
  } catch (error) {
    return res.status(400).json({ success: false, error: error?.message || "Issue failed." });
  }
});

// POST /api/hub/shops/:slug/recovery/redeem { token, newPassword } — public
// (the token IS the credential), strictly rate-limited, burn-on-use.
const redeemLimiter = new RateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Too many attempts. Try again later.",
  keyGenerator: (req) => `ratelimit:hub:redeem:${ipOf(req)}`,
});

router.post("/shops/:slug/recovery/redeem", redeemLimiter.middleware(), async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const result = await redeemRecoveryToken(slug, req.body?.token, req.body?.newPassword);
    return res.json({ success: true, ...result });
  } catch (error) {
    return res.status(400).json({ success: false, error: error?.message || "Redeem failed." });
  }
});

// GET /api/hub/shops/:slug — shop panel data (own application or staff).
// Never exposes internal engine URLs/ports — status + address only.
router.get("/shops/:slug", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const userId = req.user?.userId;
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const owned = await ownApplication(userId, slug);
    const isStaff = await isShopOwnerOrAdmin(userId, slug).catch(() => false);
    if (!owned && !isStaff) {
      return res.status(404).json({ success: false, error: "Shop not found." });
    }
    const app = owned?.app || null;
    const [node] = await db
      .select({ status: saleorNodes.status, updatedAt: saleorNodes.updatedAt })
      .from(saleorNodes)
      .where(eq(saleorNodes.shopId, slug))
      .limit(1);
    return res.json({
      success: true,
      shop: {
        slug,
        name: app?.name || slug,
        kind: app?.kind || "shop",
        planSlug: app?.planSlug || null,
        status: app?.status || "active",
        address: app?.domain || app?.assignedSubdomain || `${slug}.artemify.cloud`,
        indexable: !!app?.domain,
        nodeStatus: node?.status || null,
        role: isStaff ? "staff" : "applicant",
      },
    });
  } catch (error) {
    return next(error);
  }
});

// Secrets via hub scope (hub tokens can't use /api/shop-admin/* — that
// namespace binds the REQUEST shop, and hub requests resolve to 'hub').
// Guard: shop owner|admin (same rule as the shop-admin namespace).
router.get("/shops/:slug/secrets", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    return res.json({ success: true, shopId: slug, secrets: await listSecrets(slug) });
  } catch (error) {
    return next(error);
  }
});

router.get("/shops/:slug/secrets/:key/reveal", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    const value = await revealSecret(slug, String(req.params.key), req.user?.userId);
    return res.json({ success: true, key: String(req.params.key), value });
  } catch (error) {
    return next(error);
  }
});

router.put("/shops/:slug/secrets", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    const result = await setSecret(slug, req.body?.key, req.body?.value, req.user?.userId);
    return res.json({ success: true, shopId: slug, ...result });
  } catch (error) {
    return res.status(400).json({ success: false, error: error?.message || "Save failed." });
  }
});

router.delete("/shops/:slug/secrets/:key", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    await deleteSecret(slug, String(req.params.key), req.user?.userId);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/shops/:slug/cms — CMS login state (owner|admin). The login
// IS the applicant's email (Payload-native); password lives in Payload +
// vault (reveal via Secrets).
router.get("/shops/:slug/cms", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    const [me] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, req.user?.userId))
      .limit(1);
    const exists = me?.email ? await payloadUserExists(me.email).catch(() => false) : false;
    return res.json({ success: true, shopId: slug, username: me?.email || null, exists, url: "https://cms.artemify.cloud/admin" });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/shops/:slug/cms { password? } — create (no password) or
// change (with password) the CMS login. Returns plaintext ONCE on create.
router.post("/shops/:slug/cms", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    const [me] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, req.user?.userId))
      .limit(1);
    const owned = await ownApplication(req.user?.userId, slug);
    const name = owned?.app?.name || slug;
    if (req.body?.password) {
      const out = await setCmsPassword(slug, me?.email || "", String(req.body.password));
      return res.json({ success: true, ...out, changed: true });
    }
    const out = await ensureCmsLogin(slug, me?.email || "", name, false, {
      domain: owned?.app?.domain,
      plan: owned?.app?.planSlug,
      phone: owned?.app?.contactPhone,
    });
    return res.json({
      success: true,
      ...out,
      url: "https://cms.artemify.cloud/admin",
      warning: out.password ? "Copy now — shown once, then reveal via Secrets." : undefined,
    });
  } catch (error) {
    return res.status(400).json({ success: false, error: error?.message || "CMS setup failed." });
  }
});

// GET /api/hub/shops/:slug/media-usage — quota meter (10 GiB per account
// email across all their shops). Owner|admin only.
router.get("/shops/:slug/media-usage", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    const quota = mediaQuotaBytes();
    const emails = await ownerEmailsOfShop(slug);
    const slugs = emails.length > 0
      ? [...new Set((await Promise.all(emails.map((e) => shopsOfEmail(e)))).flat())]
      : [slug];
    const used = await mediaUsageBytes(slugs.length > 0 ? slugs : [slug]);
    const [files] = await db
      .select({ n: sql`count(*)::int` })
      .from(mediaAssets)
      .where(eq(mediaAssets.shopId, slug));
    return res.json({
      success: true,
      shopId: slug,
      usedBytes: used,
      quotaBytes: quota,
      used: formatBytes(used),
      quota: formatBytes(quota),
      percent: quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0,
      files: files?.n ?? 0,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/provision/:id/events — full event log (terminal initial load).
router.get("/provision/:id/events", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const owned = await ownApplication(req.user?.userId, String(req.params.id || ""));
    if (!owned) return res.status(404).json({ success: false, error: "Application not found." });
    const events = await getEvents(owned.app.id);
    return res.json({ success: true, application: { id: owned.app.id, slug: owned.app.slug, status: owned.app.status }, events });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/provision/:id/stream — SSE tail of the event log (the hub
// terminal). Polls the table (no pg LISTEN/NOTIFY dependency), heartbeats,
// caps at 10 minutes.
router.get("/provision/:id/stream", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const owned = await ownApplication(req.user?.userId, String(req.params.id || ""));
    if (!owned) return res.status(404).json({ success: false, error: "Application not found." });

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    const send = (event, data) => {
      try {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      } catch { /* client gone */ }
    };

    // UUIDs are random (not ordered) — track seen ids, not comparisons.
    const seen = new Set();
    let closed = false;
    req.on("close", () => {
      closed = true;
      clearInterval(timer);
      clearTimeout(killer);
    });

    const poll = async () => {
      if (closed) return;
      try {
        const events = await getEvents(owned.app.id, 500);
        const fresh = events.filter((e) => !seen.has(e.id));
        for (const e of fresh) {
          seen.add(e.id);
          send("step", { step: e.step, status: e.status, message: e.message, at: e.createdAt });
        }
        const terminal = fresh.some((e) => e.status === "error") ||
          events.some((e) => e.step === "finalize" && e.status === "done");
        if (terminal) {
          const [current] = await db
            .select({ status: hubApplications.status })
            .from(hubApplications)
            .where(eq(hubApplications.id, owned.app.id))
            .limit(1);
          send("status", { status: current?.status || "unknown" });
        }
      } catch { /* transient DB hiccup — next poll retries */ }
    };

    const timer = setInterval(poll, 2000);
    const heartbeat = setInterval(() => {
      if (!closed) {
        try { res.write(": ping\n\n"); } catch { /* ignore */ }
      }
    }, 15000);
    const killer = setTimeout(() => {
      clearInterval(timer);
      clearInterval(heartbeat);
      if (!closed) {
        try { res.end(); } catch { /* ignore */ }
      }
    }, 10 * 60 * 1000);

    req.on("close", () => clearInterval(heartbeat));
    send("status", { status: owned.app.status });
    await poll();
  } catch (error) {
    return next(error);
  }
});

export default router;
