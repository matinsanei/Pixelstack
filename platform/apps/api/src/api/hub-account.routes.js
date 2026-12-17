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
import { verifyTokenWithCache } from "../services/jwt-verification-cache.service.js";
import { isTokenRevoked } from "../services/secure-token-revocation.service.js";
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
import {
  ensureEdgeLogin,
  generateEdgePassword,
  setEdgePassword,
} from "../services/edge-access.service.js";
import { logger } from "../utils/logger.js";

const router = express.Router();

const HUB_SCOPE = "hub";
// Hub portal base URL. HUB_PUBLIC_URL wins; otherwise derive from HUB_DOMAIN
// so a stale env still lands on the hub subdomain (apex is the social home).
const HUB_URL =
  process.env.HUB_PUBLIC_URL ||
  (process.env.HUB_DOMAIN ? `https://${process.env.HUB_DOMAIN}` : "https://hub.artemify.cloud");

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

// SSO attempts: hub clients may exchange one central session for a hub one
// (valid signed token of ANY tenant — no email in the request, so there is
// nothing to enumerate). Cheap per-IP guard; forgery is impossible without
// the JWT secret, so the limit only matters for accidental client loops.
const ssoLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests. Try again later.",
});

// GET /api/hub/sso — exchange a central (storefront) session for a hub
// session. The caller already authenticated on the web app (apex/www); its
// httpOnly accessToken cookie (Domain=.artemify.cloud, any shop claim) is
// presented here via credentials:include and minted into a shop='hub' pair,
// stored as the hub token client-side. Deliberately NOT behind
// authMiddleware: that middleware enforces shop binding (central tokens are
// shop='default', the hub scope is 'hub'), which is exactly the gap this
// endpoint bridges. Verification (signature + expiry + revocation) is the
// same as authMiddleware minus the shop check.
router.get("/sso", ssoLimiter.middleware(), async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith("Bearer ")
      ? (authHeader.split(" ")[1] ?? "")
      : (req.cookies?.accessToken || "");
    if (!token) {
      return res.status(401).json({ success: false, error: "No session to exchange." });
    }

    const secrets = {
      access: process.env.JWT_ACCESS_SECRET,
      refresh: process.env.JWT_REFRESH_SECRET,
    };
    if (!secrets.access || !secrets.refresh) {
      return next(new Error("Server configuration error: JWT secrets missing."));
    }

    let payload;
    try {
      payload = verifyTokenWithCache(token, false, secrets);
    } catch {
      return res.status(401).json({ success: false, error: "Session expired. Sign in again." });
    }
    if (payload?.jti && (await isTokenRevoked(payload.jti))) {
      return res.status(401).json({ success: false, error: "Session revoked. Sign in again." });
    }
    const centralUserId = payload?.userId;
    if (!centralUserId) {
      return res.status(401).json({ success: false, error: "Invalid session." });
    }

    // Resolve the central identity to an email, then find-or-create the
    // disjoint hub account row (shop_id='hub'). Same lookup the OTP verify
    // endpoint performs after a successful code.
    const [central] = await db.select().from(users).where(eq(users.id, centralUserId)).limit(1);
    const email = typeof central?.email === "string" ? central.email.trim().toLowerCase() : "";
    if (!email) {
      return res.status(401).json({ success: false, error: "Account not found." });
    }
    if (central.isActive === false) {
      return res.status(403).json({ success: false, error: "This account is disabled." });
    }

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
      logger.info(`[HubAuth] Hub account created via SSO: ${email}`);
    }
    if (!row) {
      return next(new Error("Failed to create hub account."));
    }
    if (row.isActive === false) {
      return res.status(403).json({ success: false, error: "This account is disabled." });
    }

    // ALS is already 'hub' (router middleware) → token pair carries shop='hub'.
    const sessionInfo = getSessionInfo(req);
    const { accessToken } = await createSessionAndSetCookie(
      res,
      { id: row.id, roles: ["customer"] },
      sessionInfo,
      null,
      "hub-sso",
    );

    logger.info(`[HubAuth] Hub sign-in via SSO: ${email}`);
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

import {
  claimProfile,
  getOwnProfile,
  getPublicProfile,
  normalizeUsername,
} from "../services/platform-profile.service.js";
import {
  createSession as createStoatSession,
  ensureIdentity as ensureStoatIdentity,
  getIdentity as getStoatIdentity,
} from "../services/stoat-bridge.service.js";

// Claim rate limit: usernames are first-come-first-served — per-user throttle
// (10 claims/day is generous; the one-profile rule does the real work).
const claimLimiter = new RateLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  max: 10,
  message: "Too many username attempts. Try again tomorrow.",
  keyGenerator: (req) => `ratelimit:hub:profile:claim:${req.user?.userId || ipOf(req)}`,
});

// Public profile cards: strict per-IP (enumeration target).
const profileLookupLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: "Too many requests. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:profile:lookup:${ipOf(req)}`,
});

// GET /api/hub/profile/me — the caller's own platform profile (or null).
router.get("/profile/me", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const profile = await getOwnProfile(req.user?.userId);
    return res.json({ success: true, profile });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/profile/username { username, displayName? } — claim a handle.
router.post(
  "/profile/username",
  authMiddleware,
  requireHubToken,
  claimLimiter.middleware(),
  async (req, res, next) => {
    try {
      const { profile } = await claimProfile(req.user?.userId, req.body?.username, {
        displayName: req.body?.displayName,
      });
      return res.status(201).json({ success: true, profile });
    } catch (error) {
      if (error?.code === "TAKEN" || error?.code === "ALREADY_CLAIMED") {
        return res.status(409).json({ success: false, error: error.message });
      }
      // Validation errors are user-safe messages → 400, not 500.
      if (error instanceof Error && /username|reserved/i.test(error.message)) {
        return res.status(400).json({ success: false, error: error.message });
      }
      return next(error);
    }
  },
);

// GET /api/hub/profiles/:username — public profile card.
router.get("/profiles/:username", profileLookupLimiter.middleware(), async (req, res, next) => {
  try {
    const clean = normalizeUsername(req.params.username);
    const profile = await getPublicProfile(clean);
    if (!profile) {
      return res.status(404).json({ success: false, error: "No such user." });
    }
    return res.json({ success: true, profile });
  } catch (error) {
    // Invalid handle shape → 404 (not 400: same answer as unknown).
    return res.status(404).json({ success: false, error: "No such user." });
  }
});

// Chat link throttle: account creation is an abuse target (per-user day cap).
const chatLinkLimiter = new RateLimiter({
  windowMs: 24 * 60 * 60 * 1000,
  max: 5,
  message: "Too many chat link attempts. Try again tomorrow.",
  keyGenerator: (req) => `ratelimit:hub:chat:link:${req.user?.userId || ipOf(req)}`,
});

// GET /api/hub/chat/identity — linked Stoat account (or { linked: false }).
router.get("/chat/identity", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const identity = await getStoatIdentity(req.user?.userId);
    if (!identity) return res.json({ success: true, linked: false });
    return res.json({ success: true, linked: true, username: identity.stoatUsername });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/chat/link — create (or reuse) the caller's Stoat account.
router.post(
  "/chat/link",
  authMiddleware,
  requireHubToken,
  chatLinkLimiter.middleware(),
  async (req, res, next) => {
    try {
      const identity = await ensureStoatIdentity(req.user?.userId);
      return res.status(identity.created ? 201 : 200).json({ success: true, ...identity });
    } catch (error) {
      if (error?.code === "STOAT_CREATE_FAILED" || error?.code === "STOAT_BAD_RESPONSE") {
        return res.status(502).json({ success: false, error: error.message });
      }
      return next(error);
    }
  },
);

// POST /api/hub/chat/session — fresh Stoat session token for the web client.
// Short per-user throttle: tokens are cheap to mint, expensive to leak.
const chatSessionLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: "Too many session requests. Slow down.",
  keyGenerator: (req) => `ratelimit:hub:chat:session:${req.user?.userId || ipOf(req)}`,
});

router.post(
  "/chat/session",
  authMiddleware,
  requireHubToken,
  chatSessionLimiter.middleware(),
  async (req, res, next) => {
    try {
      const session = await createStoatSession(req.user?.userId);
      return res.json({ success: true, ...session });
    } catch (error) {
      if (error?.code === "NOT_LINKED") {
        return res.status(409).json({ success: false, error: error.message });
      }
      if (error?.code === "STOAT_LOGIN_FAILED") {
        return res.status(502).json({ success: false, error: error.message });
      }
      return next(error);
    }
  },
);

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

// GET /api/hub/shops/:slug/edge — edge (Authelia) login state (owner|admin).
// The edge identity IS the owner's hub email (LLDAP, `clients` group); the
// password is captured in the hub and shown once, reveal via Secrets after.
router.get("/shops/:slug/edge", authMiddleware, requireHubToken, async (req, res, next) => {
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
    const state = me?.email
      ? await ensureEdgeLogin(me.email).catch((e) => ({ error: e?.message || "Edge lookup failed." }))
      : null;
    return res.json({
      success: true,
      shopId: slug,
      username: me?.email || null,
      ...(state || {}),
      artemisUrl: "https://artemis.artemify.cloud",
      cmsUrl: "https://cms.artemify.cloud/admin",
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/shops/:slug/edge { password? } — create (no password → secure
// generated) or change (with password) the edge password. Plaintext ONCE.
router.post("/shops/:slug/edge", authMiddleware, requireHubToken, async (req, res, next) => {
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
    if (!me?.email) {
      return res.status(400).json({ success: false, error: "Account email missing." });
    }
    const password = req.body?.password ? String(req.body.password) : generateEdgePassword();
    const generated = !req.body?.password;
    await setEdgePassword(slug, me.email, password);
    return res.json({
      success: true,
      shopId: slug,
      username: me.email,
      ...(generated ? { password } : { changed: true }),
      warning: generated ? "Copy now — shown once, then reveal via Secrets." : undefined,
    });
  } catch (error) {
    return res.status(400).json({ success: false, error: error?.message || "Edge setup failed." });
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

// ---- Inbox (GitHub-style notifications, per-user) ----

// ---- Passwordless hop hub → apps (Authelia replacement) ----

// GET /api/hub/sso/authorize?app=artemis|cms&slug=
// Hub-authenticated browser entry point. Unauthenticated browsers are sent
// to the hub login with ?next= back here (zero typing when already in).
//  - app=artemis: any hub user → HMAC ticket → artemis /auth/sso.
//  - app=cms: shop owner|admin → server-side Payload login with the VAULT
//    password → payload-token cookie (Domain=.artemify.cloud) + redirect.
//    No Payload code changes, no password typing, no Authelia screen.
router.get("/sso/authorize", (req, res, next) => {
  authMiddleware(req, res, (err) => {
    if (err) {
      const back = encodeURIComponent(`/api/hub/sso/authorize?${new URLSearchParams(req.query).toString()}`);
      return res.redirect(302, `https://artemify.cloud/login?next=${back}`);
    }
    handleSsoAuthorize(req, res, next).catch(next);
  });
});

async function handleSsoAuthorize(req, res) {
  const app = String(req.query?.app || "");
  const slug = String(req.query?.slug || "").trim().toLowerCase();
  const [me] = await db
    .select({ email: users.email, role: users.role })
    .from(users)
    .where(eq(users.id, req.user?.userId))
    .limit(1);
  if (!me?.email) {
    return res.status(400).json({ success: false, error: "Account email missing." });
  }
  const { mintTicket, appRoleFor } = await import("../services/hub-sso.service.js");
  const role = appRoleFor(me.role);

  if (app === "artemis") {
    const ticket = mintTicket("artemis", me.email, role);
    return res.redirect(302, `https://artemis.artemify.cloud/auth/sso?ticket=${ticket}`);
  }

  if (app === "cms") {
    if (!slug) {
      return res.status(400).json({ success: false, error: "slug is required for CMS hop." });
    }
    if (!(await isShopOwnerOrAdmin(req.user?.userId, slug))) {
      return res.status(403).json({ success: false, error: "Shop owner or admin only." });
    }
    const { revealSecret } = await import("../services/shop-secrets.service.js");
    const password = await revealSecret(slug, "CMS_ADMIN_PASSWORD", req.user?.userId).catch(() => null);
    if (!password) {
      return res.status(400).json({
        success: false,
        error: "No CMS password stored yet — set it on the shop page first (one click).",
      });
    }
    const axios = (await import("axios")).default;
    const base = process.env.PAYLOAD_CMS_URL || "http://payload-cms:3000";
    let token;
    try {
      const r = await axios.post(
        `${base}/api/users/login`,
        { email: me.email, password },
        { timeout: 15_000 },
      );
      token = r.data?.token;
    } catch (e) {
      return res.status(400).json({ success: false, error: "CMS login failed — reset the CMS password and retry." });
    }
    if (!token) {
      return res.status(400).json({ success: false, error: "CMS login returned no token." });
    }
    res.setHeader(
      "Set-Cookie",
      `payload-token=${token}; Domain=.artemify.cloud; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=7200`,
    );
    return res.redirect(302, "https://cms.artemify.cloud/admin");
  }

  return res.status(400).json({ success: false, error: "app must be artemis or cms." });
}

// GET /api/hub/me/role — { isPlatformAdmin } from the DB row (hub tokens
// always carry roles ["customer"], so token roles can't gate hub admin UI).
router.get("/me/role", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const [row] = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, req.user?.userId))
      .limit(1);
    return res.json({ success: true, isPlatformAdmin: row?.role === "admin" });
  } catch (error) {
    return next(error);
  }
});

// Platform-admin guard for hub admin endpoints (DB role, not token roles).
async function requireHubPlatformAdmin(req, res, next) {
  try {
    const [row] = await db
      .select({ role: users.role, shopId: users.shopId })
      .from(users)
      .where(eq(users.id, req.user?.userId))
      .limit(1);
    if (row?.role === "admin" && row?.shopId === HUB_SCOPE) return next();
    return res.status(403).json({ success: false, error: "Platform admin only." });
  } catch (error) {
    return next(error);
  }
}

// GET /api/hub/notifications?unread=1&limit=50 — my inbox + unread count.
router.get("/notifications", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const { listForUser, unreadCount } = await import("../services/hub-inbox.service.js");
    const unreadOnly = String(req.query?.unread || "") === "1";
    const limit = Math.min(Math.max(parseInt(String(req.query?.limit || "50"), 10) || 50, 1), 200);
    const [items, unread] = await Promise.all([
      listForUser(req.user?.userId, limit, unreadOnly),
      unreadCount(req.user?.userId),
    ]);
    return res.json({ success: true, items, unread });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/notifications/:id — detail view (own rows only)
router.get("/notifications/:id", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const { getForUser, markRead } = await import("../services/hub-inbox.service.js");
    const item = await getForUser(req.user?.userId, String(req.params.id || ""));
    if (!item) return res.status(404).json({ success: false, error: "Not found." });
    // Viewing IS reading (detail page replaces the click-to-read flow).
    if (!item.read_at) await markRead(req.user?.userId, item.id).catch(() => {});
    return res.json({ success: true, item: { ...item, read_at: item.read_at || new Date().toISOString() } });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/notifications/:id/read
router.post("/notifications/:id/read", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const { markRead } = await import("../services/hub-inbox.service.js");
    const ok = await markRead(req.user?.userId, String(req.params.id || ""));
    return res.json({ success: true, read: ok });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/notifications/read-all
router.post("/notifications/read-all", authMiddleware, requireHubToken, async (req, res, next) => {
  try {
    const { markAllRead } = await import("../services/hub-inbox.service.js");
    const count = await markAllRead(req.user?.userId);
    return res.json({ success: true, read: count });
  } catch (error) {
    return next(error);
  }
});

// ---- Hub admin: moderation + broadcast ----

// POST /api/hub/admin/notifications { emails[]|broadcast, kind, title, body, link }
router.post("/admin/notifications", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const svc = await import("../services/hub-inbox.service.js");
    const { emails, broadcast: all, kind, title, body, link } = req.body ?? {};
    if (!title || typeof title !== "string") {
      return res.status(400).json({ success: false, error: "title is required." });
    }
    const notice = { kind, title, body, link };
    const count = all ? await svc.broadcast(notice) : await svc.notifyEmails(emails || [], notice);
    return res.json({ success: true, sent: count });
  } catch (error) {
    return res.status(400).json({ success: false, error: error?.message || "Send failed." });
  }
});

// GET /api/hub/admin/shops/overview — counts, leased subdomains, recent uploads.
router.get("/admin/shops/overview", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const { sql } = await import("drizzle-orm");
    const byStatus = await db.execute(sql`
      SELECT status::text AS status, count(*)::int AS n FROM hub_applications GROUP BY status`);
    const suspended = await db.execute(sql`
      SELECT count(*)::int AS n FROM hub_applications WHERE suspended = true`);
    const leased = await db.execute(sql`
      SELECT count(*)::int AS n FROM hub_applications
      WHERE assigned_subdomain IS NOT NULL AND assigned_subdomain <> ''`);
    const recentUploads = await db
      .select({
        id: mediaAssets.id,
        shopId: mediaAssets.shopId,
        key: mediaAssets.key,
        url: mediaAssets.url,
        mime: mediaAssets.mime,
        size: mediaAssets.size,
        createdAt: mediaAssets.createdAt,
      })
      .from(mediaAssets)
      .orderBy(desc(mediaAssets.createdAt))
      .limit(30);
    const recentApps = await db
      .select({
        id: hubApplications.id,
        slug: hubApplications.slug,
        name: hubApplications.name,
        status: hubApplications.status,
        contactEmail: hubApplications.contactEmail,
        suspended: hubApplications.suspended,
        createdAt: hubApplications.createdAt,
      })
      .from(hubApplications)
      .orderBy(desc(hubApplications.createdAt))
      .limit(20);
    const suspendedShops = await db
      .select({
        slug: hubApplications.slug,
        name: hubApplications.name,
        suspendedReason: hubApplications.suspendedReason,
        suspendedAt: hubApplications.suspendedAt,
      })
      .from(hubApplications)
      .where(eq(hubApplications.suspended, true));
    return res.json({
      success: true,
      byStatus: byStatus.rows || byStatus,
      suspendedCount: suspended.rows?.[0]?.n ?? suspended[0]?.n ?? 0,
      leasedSubdomains: leased.rows?.[0]?.n ?? leased[0]?.n ?? 0,
      recentUploads,
      recentApps,
      suspendedShops,
    });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/admin/shops/:slug/media?limit=&offset= — cross-shop asset browser.
router.get("/admin/shops/:slug/media", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const { listAssets } = await import("../services/media-store.service.js");
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const limit = Math.min(Math.max(parseInt(String(req.query?.limit || "50"), 10) || 50, 1), 200);
    const offset = Math.max(parseInt(String(req.query?.offset || "0"), 10) || 0, 0);
    return res.json({ success: true, shopId: slug, items: await listAssets(slug, limit, offset) });
  } catch (error) {
    return next(error);
  }
});

// DELETE /api/hub/admin/shops/:slug/media/:assetId — takedown (row + S3 object).
router.delete("/admin/shops/:slug/media/:assetId", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const { deleteAsset } = await import("../services/media-store.service.js");
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const ok = await deleteAsset(slug, String(req.params.assetId || ""));
    if (!ok) return res.status(404).json({ success: false, error: "Asset not found." });
    return res.json({ success: true, deleted: true });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/admin/shops/:slug/suspend { reason } — reversible kill-switch.
router.post("/admin/shops/:slug/suspend", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const reason = String(req.body?.reason || "").trim().slice(0, 500) || "Policy violation — contact support.";
    const [app] = await db.select().from(hubApplications).where(eq(hubApplications.slug, slug)).limit(1);
    if (!app) return res.status(404).json({ success: false, error: "Shop not found." });
    await db
      .update(hubApplications)
      .set({ suspended: true, suspendedReason: reason, suspendedAt: new Date(), updatedAt: new Date() })
      .where(eq(hubApplications.slug, slug));
    const svc = await import("../services/hub-inbox.service.js");
    await svc.notifyEmails([app.contactEmail], {
      kind: "critical",
      title: `Shop suspended — ${slug}`,
      body: `Your shop "${slug}" was suspended: ${reason} Contact support to appeal.`,
      link: "/dashboard",
    }).catch(() => 0);
    return res.json({ success: true, shopId: slug, suspended: true });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/admin/shops/:slug/unsuspend
router.post("/admin/shops/:slug/unsuspend", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    await db
      .update(hubApplications)
      .set({ suspended: false, suspendedReason: null, suspendedAt: null, updatedAt: new Date() })
      .where(eq(hubApplications.slug, slug));
    const [app] = await db.select().from(hubApplications).where(eq(hubApplications.slug, slug)).limit(1);
    if (app) {
      const svc = await import("../services/hub-inbox.service.js");
      await svc.notifyEmails([app.contactEmail], {
        kind: "success",
        title: `Shop restored — ${slug}`,
        body: `Your shop "${slug}" is live again.`,
        link: "/dashboard",
      }).catch(() => 0);
    }
    return res.json({ success: true, shopId: slug, suspended: false });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/admin/users/lookup?email= — resolve hub account for moderation.
router.get("/admin/users/lookup", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const email = String(req.query?.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, error: "email is required." });
    const rows = await db
      .select({ id: users.id, email: users.email, role: users.role, isActive: users.isActive, shopId: users.shopId })
      .from(users)
      .where(eq(users.email, email))
      .limit(10);
    return res.json({ success: true, users: rows.filter((r) => r.shopId === HUB_SCOPE) });
  } catch (error) {
    return next(error);
  }
});

// POST /api/hub/admin/users/:id/disable { disabled: true|false } — reversible.
// Hub login already 403s disabled accounts; active sessions are revoked too.
router.post("/admin/users/:id/disable", authMiddleware, requireHubToken, requireHubPlatformAdmin, async (req, res, next) => {
  try {
    const id = String(req.params.id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({ success: false, error: "Invalid user id." });
    }
    const disabled = req.body?.disabled !== false;
    const [updated] = await db
      .update(users)
      .set({ isActive: !disabled })
      .where(and(eq(users.id, id), eq(users.shopId, HUB_SCOPE)))
      .returning({ id: users.id });
    if (!updated) {
      return res.status(404).json({ success: false, error: "Hub user not found." });
    }
    // Synchronize active status directly to Saleor account_user
    const { syncUserProfileToSaleor } = await import('../services/saleor-user.service.js');
    syncUserProfileToSaleor(id).catch(() => {});
    if (disabled) {
      const { sql } = await import("drizzle-orm");
      // Collect the sids first: deleting the rows stops refresh, the sid
      // markers stop the access tokens that are already out there.
      const deleted = await db.execute(
        sql`DELETE FROM sessions WHERE user_id = ${id}::uuid RETURNING id`,
      );
      const { revokeSessionId } = await import("../services/secure-token-revocation.service.js");
      for (const row of deleted?.rows || []) {
        await revokeSessionId(row.id);
      }
    }
    return res.json({ success: true, id, disabled });
  } catch (error) {
    return next(error);
  }
});

export default router;
