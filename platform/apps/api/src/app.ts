import express, { Express } from "express";
import crypto from "crypto";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import helmet from "helmet";
import { logger } from "./utils/logger.js";
import { errorHandler } from "./utils/errorHandler.js";
import {
  metricsMiddleware,
  metricsHandler,
} from "./services/metrics.service.js";
import { adminAuthMiddleware } from "./middlewares/adminAuth.middleware.js";
import { enhancedAdminAuthMiddleware } from "./middlewares/enhanced-admin-auth.middleware.js";
import { adminAuditMiddleware } from "./middlewares/adminAudit.middleware.js";
import { adminRateGuard } from "./middlewares/adminRatelimit.middleware.js";
import { authMiddleware } from "./middlewares/auth.middleware.js";
import {
  generalRateLimit,
  authRateLimit,
  authIpLimiter,
  googleAuthLimiter,
  refreshRateLimit,
  blockMiddleware,
  searchRateLimit,
  browsingRateLimit,
  otpCodeSendLimiter,
  otpCodeSendIpLimiter,
  otpVerifyLimiter,
} from "./middleware/rate-limiter.middleware.js";
import { performanceMiddleware } from "./services/performance-monitor.service.js";
import { requestContextMiddleware } from "./middleware/request-context.middleware.js";
import { suspensionGuard } from "./middleware/suspensionGuard.middleware.js";
import {
  CORS_ALLOWED_HEADERS,
  corsOriginHandler,
} from "./middleware/cors.middleware.js";

// --- Core Routes ---
import authRoutes from "./api/auth.routes.js";
import sessionRoutes from "./api/session.routes.js";
import userRoutes from "./api/user.routes.js";
import layoutRoutes from "./api/layout.routes.js";
import filterRoutes from "./api/filters.routes.js";
import productRoutes from "./api/products.routes.js";
import catalogRoutes from "./api/catalog.routes.js";
import catalogCheckoutRoutes from "./api/catalog-checkout.routes.js";
import mediaRoutes from "./api/media.routes.js";
import searchRoutes from "./api/search.routes.js";
import reviewRoutes from "./api/review.routes.js";
import recommendationRoutes from "./api/recommendations.routes.js";
import blogRoutes from "./api/blog.routes.js";
import infoRoutes from "./api/info.routes.js";
import cartRoutes from "./api/cartUnified.routes.js";
import authConfirmRoutes from "./api/auth-confirm.routes.js";
import authSetupRoutes from "./api/auth-setup.routes.js";
import analyticsRoutes from "./api/analytics.routes.js";
import seoRoutes from "./api/seo.routes.js";
import shopsRoutes from "./api/shops.routes.js";
import hubRoutes from "./api/hub.routes.js";
import hubAccountRoutes from "./api/hub-account.routes.js";
import socialRoutes from "./api/social.routes.js";
import suggestionsRoutes from "./api/suggestions.routes.js";
import productMetadataRoutes from "./api/productMetadata.routes.js";
import webhookRoutes from "./api/webhook.routes.js";
import dockerRoutes from "./api/docker.routes.js";
import paymentRoutes from "./api/payment.routes.js";
import categoryTreeRoutes from "./api/category-tree.routes.js";

// --- Module Routes ---
import addressRoutes from "./modules/addresses/addresses.routes.js";
import walletRoutes from "./modules/wallet/wallet.routes.js";
import orderRoutes from "./modules/orders/orders.routes.js";
import ticketRoutes from "./modules/tickets/tickets.routes.js";

// --- Admin Routes ---
import adminSalesRoutes from "./routes/admin/sales.routes.js";
import adminExecutiveRoutes from "./routes/admin/executive.routes.js";
import adminOperationsRoutes from "./routes/admin/operations.routes.js";
import adminCustomerRoutes from "./routes/admin/customer.routes.js";
import adminFinancialRoutes from "./routes/admin/financial.routes.js";
import adminTicketsRoutes from "./routes/admin/tickets.routes.js";
import adminPaymentsRoutes from "./routes/admin/payments.routes.js";
import adminMembersRoutes from "./routes/admin/members.routes.js";
import adminCartsRoutes from "./routes/admin/carts.routes.js";
import adminSystemRoutes from "./routes/admin/system.routes.js";
import adminOrdersRoutes from "./routes/admin/orders.routes.js";
import adminRolesRoutes from "./routes/admin/roles.routes.js";
import adminLdapRoutes from "./routes/admin/lldap.routes.js";
import adminPrintRoutes from "./routes/admin/print.routes.js";
import adminInventoryRoutes from "./routes/admin/inventory.routes.js";
import adminCatalogRoutes from "./routes/admin/catalog.routes.js";
import adminProductRoutes from "./routes/admin/products.routes.js";
import adminShopMembersRoutes from "./routes/admin/shop-members.routes.js";
import adminHubApplicationsRoutes from "./routes/admin/hub-applications.routes.js";
import adminCmsTemplatesRoutes from "./routes/admin/cms-templates.routes.js";
import shopAdminRoutes from "./routes/admin/shop-admin.routes.js";
import { shopAdminMiddleware } from "./middlewares/shopAdmin.middleware.js";
import adminSocialRoutes from "./routes/admin/social.routes.js";
import adminSaleorNodesRoutes from "./routes/admin/saleor-nodes.routes.js";
import adminLogisticsRoutes from "./api/admin/logistics.routes.js";
import printAgentRoutes from "./routes/print-agent.routes.js";

// --- Monitoring Routes ---
import dbMonitoringRoutes from "./routes/db-monitoring.routes.js";
import healthRoutes from "./routes/health.routes.js";
import metricsRoutes from "./routes/metrics.routes.js";
import reconciliationRoutes from "./routes/reconciliation.routes.js";
import cachePurgeRoutes from "./api/cache-purge.routes.js";
import circuitBreakerRoutes from "./routes/circuit-breaker.routes.js";

// --- Cache Monitoring Controller (mounted as router) ---
import cacheMonitoringRouter from "./controllers/cache-monitoring.controller.js";
import publicLogisticsRoutes from "./api/logistics.public.routes.js";

import { ensureSaleorViews } from "./db/saleor-init.js";
import { startMetricsLogging } from "./services/cache-monitoring.service.js";

export const createApp = (): Express => {
  const app = express();

  app.set("trust proxy", 2); // Trust edge reverse proxies only (prevent X-Forwarded-For spoofing)
  // With trust proxy=true, req.ip resolves to the leftmost (real client) IP in X-Forwarded-For.

  // 1. Security
  app.use(helmet({ xXssProtection: true }));
  app.use(
    cors({
      origin: corsOriginHandler,
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
      allowedHeaders: CORS_ALLOWED_HEADERS,
      exposedHeaders: [
        "X-Total-Count",
        "X-Page-Count",
        "X-Cache",
        "X-Cache-Key",
        "X-Response-Time",
      ],
      maxAge: 86400,
    }),
  );

  // 2. Core Middlewares
  app.use(compression({ level: 6 }));
  app.use(cookieParser());
  // Inject per-request channel/locale context via AsyncLocalStorage.
  // Must run before any route handler so RequestContextStore.get() is always populated.
  app.use(requestContextMiddleware);
  // Shop suspension kill-switch (moderation). 403s suspended shops' traffic;
  // hub + platform-admin paths skip it. Fail-open on DB trouble.
  const shopSuspensionGuard = suspensionGuard();
  app.use((req, res, next) => {
    if (req.path === "/api/internal/alerts/webhook") {
      return next();
    }
    return shopSuspensionGuard(req, res, next);
  });

  // 3. Webhook routes need raw body for HMAC verification BEFORE json parsing
  app.use("/api/webhooks", express.raw({ type: "application/json", limit: "256kb" }));

  // 4. Global JSON body parsing for all other routes.
  //    express.raw() above sets req._body, so express.json() skips webhooks
  //    and leaves their raw buffer intact for HMAC verification.
  app.use(express.json({ limit: "256kb" }));

  // 5. Observability (Prometheus HTTP metrics)
  app.use(metricsMiddleware());
  app.use(performanceMiddleware);
  app.use((req, res, next) => {
    // Per-request traffic log: DEBUG only, emitted on finish so it carries
    // status + duration + a request id. At info this is silent — request
    // volumes live in Prometheus counters; slow/errors log separately.
    const rid = crypto.randomUUID();
    const t0 = Date.now();
    res.on("finish", () => {
      const ms = Date.now() - t0;
      logger.debug(
        `[HTTP] ${req.method} ${req.originalUrl?.split("?")[0] || req.url} status=${res.statusCode} duration=${ms}ms reqId=${rid}`,
      );
    });
    next();
  });

  // 4. IP Block check (Redis-backed)
  app.use(blockMiddleware());

  // 5. Health probes — no auth, no rate limit (Kubernetes/load-balancer)
  app.use("/health", healthRoutes);

  // 6. Prometheus metrics scrape endpoint (Protected: Internal network / Prometheus only)
  app.get("/metrics", (req, res, next) => {
    // If request went through Traefik/LoadBalancer, it will have X-Forwarded-For.
    // Prometheus scrapes directly over the docker overlay network via container ports, so it won't have this.
    if (req.headers["x-forwarded-for"] || req.ips.length > 0) {
      res.status(403).json({ error: "Access denied. Internal endpoint only." });
      return;
    }
    next();
  }, metricsHandler);

  // 7. Extended metrics + performance (JSON, Prometheus)
  // Protected: only internal / admin can scrape
  app.use(
    "/internal/metrics",
    authMiddleware,
    adminAuthMiddleware,
    metricsRoutes,
  );

  // 8. Cache monitoring dashboard (admin-only)
  app.use(
    "/internal/cache",
    authMiddleware,
    adminAuthMiddleware,
    cacheMonitoringRouter,
  );

  // 8b. Alertmanager internal webhook receiver (Docker network only)
  app.post("/api/internal/alerts/webhook", (req, res) => {
    if (req.headers["x-forwarded-for"] || req.ips.length > 0) {
      res.status(403).json({ error: "Access denied. Internal endpoint only." });
      return;
    }
    const payload = req.body as {
      status?: string;
      alerts?: Array<{ status?: string; labels?: Record<string, string> }>;
    } | undefined;
    const alerts = Array.isArray(payload?.alerts) ? payload.alerts : [];
    const alertNames = alerts
      .map((a) => a.labels?.alertname)
      .filter((name): name is string => Boolean(name));
    logger.warn(
      `[Alertmanager] status=${payload?.status ?? "unknown"} count=${alerts.length} alerts=${alertNames.join(",") || "none"}`,
    );
    res.status(200).json({ received: true, alerts: alerts.length });
  });

  // 9. Main API router
  const apiRouter = express.Router();

  // Global rate limit on all /api routes
  apiRouter.use(generalRateLimit.middleware());

  // Auth (tighter limit on credential endpoints, separate limit on refresh)
  // Layered, all Redis-backed so they hold across cluster workers:
  //  - otpCodeSendIpLimiter / otpCodeSendLimiter: per-IP + per-target code sends
  //  - otpVerifyLimiter: per-IP+identifier+device verification attempts
  //  - authIpLimiter: per-IP aggregate over ALL credential routes — rotating the
  //    email/phone cannot bypass it (every attempt drains the same IP bucket)
  //  - authRateLimit: per-email/phone account lockout
  //  - googleAuthLimiter: per-IP cap on the Google OAuth redirect + callback
  apiRouter.use("/auth/refresh", refreshRateLimit.middleware());
  apiRouter.use(
    "/auth",
    otpCodeSendIpLimiter.middleware(),
    otpCodeSendLimiter.middleware(),
    otpVerifyLimiter.middleware(),
    authIpLimiter.middleware(),
    googleAuthLimiter.middleware(),
    authRateLimit.middleware(),
    authRoutes,
  );
  apiRouter.use(
    "/auth/confirm",
    authIpLimiter.middleware(),
    authRateLimit.middleware(),
    authConfirmRoutes,
  );
  apiRouter.use(
    "/auth/setup",
    authIpLimiter.middleware(),
    authRateLimit.middleware(),
    authSetupRoutes,
  );
  apiRouter.use("/sessions", sessionRoutes);
  apiRouter.use("/me", userRoutes);

  // Public data routes (browsing-specific rate limit: 200 req/min)
  // Stricter body limits for lightweight endpoints
  const smallBodyLimit = express.json({ limit: "100kb" });
  apiRouter.use("/layout", browsingRateLimit.middleware(), layoutRoutes);
  apiRouter.use("/filters", browsingRateLimit.middleware(), smallBodyLimit, filterRoutes);
  apiRouter.use("/products", browsingRateLimit.middleware(), smallBodyLimit, productRoutes);
  apiRouter.use("/catalog", browsingRateLimit.middleware(), smallBodyLimit, catalogRoutes);
  apiRouter.use("/catalog", browsingRateLimit.middleware(), smallBodyLimit, catalogCheckoutRoutes);
  // Tenant media library (authenticated; shop from request context, never params).
  apiRouter.use("/media", authMiddleware, shopAdminMiddleware, smallBodyLimit, mediaRoutes);
  apiRouter.use("/search", searchRateLimit.middleware(), searchRoutes);
  apiRouter.use("/reviews", smallBodyLimit, reviewRoutes);
  apiRouter.use("/shops", browsingRateLimit.middleware(), smallBodyLimit, shopsRoutes);
  // Hub storefront API — isolated public surface (own rate limits inside).
  apiRouter.use("/hub", smallBodyLimit, hubRoutes);
  // Hub account APIs (auth/send|verify, me, my-applications) — same /hub
  // prefix, own router with hub-tenant ALS scoping inside.
  apiRouter.use("/hub", smallBodyLimit, hubAccountRoutes);
  // Social graph (feed/posts/votes/follows) — reads proxy to social-rust
  // gRPC, writes hit Drizzle. Own router, hub-tenant ALS scoping inside.
  apiRouter.use("/hub/social", smallBodyLimit, socialRoutes);
  apiRouter.use("/recommendations", browsingRateLimit.middleware(), recommendationRoutes);
  apiRouter.use("/blog", browsingRateLimit.middleware(), blogRoutes);
  apiRouter.use("/info", browsingRateLimit.middleware(), infoRoutes);
  apiRouter.use("/seo", browsingRateLimit.middleware(), seoRoutes);
  apiRouter.use("/suggestions", browsingRateLimit.middleware(), suggestionsRoutes);
  apiRouter.use("/product-metadata", browsingRateLimit.middleware(), smallBodyLimit, productMetadataRoutes);
  // Payload CMS category tree (tenant-scoped).
  apiRouter.use(
    "/category-tree",
    browsingRateLimit.middleware(),
    categoryTreeRoutes,
  );
  apiRouter.use("/webhooks", webhookRoutes);
  apiRouter.use("/logistics", publicLogisticsRoutes);

  // Authenticated user routes
  apiRouter.use("/cart", cartRoutes);
  apiRouter.use("/payments", paymentRoutes);
  apiRouter.use("/analytics", analyticsRoutes);
  apiRouter.use("/addresses", addressRoutes);
  apiRouter.use("/wallet", walletRoutes);
  apiRouter.use("/orders", orderRoutes);
  apiRouter.use("/tickets", ticketRoutes);

  // Printer agent endpoints — protected by PRINT_TOKEN / agent token, NOT admin JWT.
  // MUST be mounted before the JWT-guarded /admin router below.
  apiRouter.use("/admin", printAgentRoutes);

  // Internal ops (enhanced admin-gated with audit trail)
  apiRouter.use("/docker", authMiddleware, enhancedAdminAuthMiddleware, adminAuditMiddleware, dockerRoutes);
  apiRouter.use("/cache", authMiddleware, enhancedAdminAuthMiddleware, adminAuditMiddleware, cachePurgeRoutes);
  apiRouter.use("/db", authMiddleware, enhancedAdminAuthMiddleware, adminAuditMiddleware, dbMonitoringRoutes);
  apiRouter.use("/reconciliation", authMiddleware, enhancedAdminAuthMiddleware, adminAuditMiddleware, reconciliationRoutes);
  apiRouter.use("/circuit-breakers", authMiddleware, enhancedAdminAuthMiddleware, adminAuditMiddleware, circuitBreakerRoutes);

  // Admin dashboard sub-router
  const adminRouter = express.Router();
  adminRouter.use("/sales", adminSalesRoutes);
  adminRouter.use("/executive", adminExecutiveRoutes);
  adminRouter.use("/operations", adminOperationsRoutes);
  adminRouter.use("/financial", adminFinancialRoutes);
  adminRouter.use("/customers", adminCustomerRoutes);
  adminRouter.use("/tickets", adminTicketsRoutes);
  adminRouter.use("/payments", adminPaymentsRoutes);
  adminRouter.use("/members", adminMembersRoutes);
  adminRouter.use("/carts", adminCartsRoutes);
  adminRouter.use("/system", adminSystemRoutes);
  adminRouter.use("/orders", adminOrdersRoutes);
  adminRouter.use("/roles", adminRolesRoutes);
  adminRouter.use("/lldap", adminLdapRoutes);
  adminRouter.use("/logistics", adminLogisticsRoutes);
  adminRouter.use("/print", adminPrintRoutes);
  adminRouter.use("/inventory", adminInventoryRoutes);
  adminRouter.use("/catalog", adminCatalogRoutes);
  adminRouter.use("/products", adminProductRoutes);
  adminRouter.use("/shop-members", adminShopMembersRoutes);
  adminRouter.use("/hub-applications", adminHubApplicationsRoutes);
  adminRouter.use("/cms-templates", adminCmsTemplatesRoutes);
  adminRouter.use("/saleor-nodes", adminSaleorNodesRoutes);
  adminRouter.use("/social", adminSocialRoutes);
  // Enhanced admin auth with fail-closed security checks
  apiRouter.use("/admin", authMiddleware, enhancedAdminAuthMiddleware, adminAuditMiddleware, adminRateGuard, adminRouter);
  // Tenant self-service: shop staff (owner|admin|manager of their OWN shop)
  // manage their catalog and staff here. Every route binds shop selectors
  // to the caller's token shop — cross-shop access is a 403 by construction.
  apiRouter.use("/shop-admin", authMiddleware, shopAdminMiddleware, shopAdminRoutes);

  app.use("/api", apiRouter);

  // 10. Error Handling
  app.use((_req, res) => res.status(404).json({ error: "Endpoint Not Found" }));
  app.use(errorHandler);

  return app;
};

const app = createApp();

export { ensureSaleorViews };
startMetricsLogging(60_000);

export default app;
