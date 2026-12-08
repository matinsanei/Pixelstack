import http from "http";
import cluster from "cluster";
import { createApp, ensureSaleorViews } from "./app.js";
import { PORT } from "./config/index.js";
import { logger } from "./utils/logger.js";
import { db } from "./config/drizzle.js";
import { warmAllCaches } from "./services/cache-warming.service.js";
import { initializeSearchIndex } from "./services/search.service.js";
import {
  startReconciliationCron,
  stopReconciliationCron,
} from "./services/payment/reconciliation.service.js";
import {
  startOrderFinalizer,
  stopOrderFinalizer,
} from "./services/payment/order-finalizer.service.js";
import {
  startViewsRefreshCron,
  stopViewsRefreshCron,
} from "./services/saleor-views-refresh.service.js";
import { primaryPool, replicaPools } from "./config/database-pool.js";
import { initializeReplicaHealthMonitor } from "./services/replica-health.service.js";
import { loadSecretStore, subscribeSecretInvalidations } from "./services/secret-store.service.js";
import { subscribeToInvalidationEvents } from "./services/cache-invalidation.service.js";
import { startRealtimePushRelay } from "./services/realtime-push-relay.service.js";
import { startStoriesGcCron } from "./services/stories-gc.service.js";
import { userSyncWorker } from "./workers/user-sync.worker.js";
import { runSelfHeal } from "./db/self-heal.service.js";
import { initOrchestrator } from "./services/init-orchestrator.service.js";
import { startShippingBootstrapper } from "./services/shipping-bootstrapper.service.js";
import { safely } from "./utils/safely.js";
// Suppress console.log/info/warn/debug when LOG_LEVEL=error
const _LOG_LEVEL = process.env.LOG_LEVEL || "info";
if (_LOG_LEVEL === "error") {
  const noop = () => { };
  console.log = noop;
  console.info = noop;
  console.warn = noop;
  console.debug = noop;
  // Keep console.error intact
}

const WORKERS = parseInt(process.env.WORKERS || "1", 10);
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const MAX_RESTARTS = 5;
const RESTART_BACKOFF_MS = 5000;

// Browser-visible base URL for building the Saleor webhook target link shown at startup.
// PUBLIC_API_URL is the public address; falls back to DOMAIN_NAME/API_BASE_URL, then internal.
const PUBLIC_API_URL =
  process.env.PUBLIC_API_URL ||
  process.env.API_BASE_URL ||
  (process.env.DOMAIN_NAME ? `https://api.${process.env.DOMAIN_NAME}` : "http://custom-api:3000");

const SALEOR_WEBHOOK_TARGET = `${PUBLIC_API_URL}/api/webhooks/saleor/product`;

function logSaleorWebhookUrl(): void {
  logger.info("══════════════════════════════════════════════════════════════");
  logger.info("💡 Saleor Product Webhook Target URL (for Saleor Dashboard → Webhooks):");
  logger.info(`   ${SALEOR_WEBHOOK_TARGET}`);
  logger.info("   Events: product_created, product_updated, product_deleted,");
  logger.info("           promotion_created, promotion_updated, promotion_deleted,");
  logger.info("           promotion_started, promotion_ended");
  logger.info("   (promotion events are REQUIRED — without them price changes from");
  logger.info("   discounts stay stale until the 5-minute safety-net cron.)");
  logger.info("   Set the webhook secret as SALEOR_WEBHOOK_SECRET (admin panel).");
  logger.info("══════════════════════════════════════════════════════════════");
}

if (cluster.isPrimary && IS_PRODUCTION && WORKERS > 1) {
  logger.info(
    `Master ${process.pid}: spawning ${WORKERS} workers (Node ${process.version})`,
  );

  // Run one-time startup tasks in master
  ensureSaleorViews().catch((err) =>
    logger.error("Saleor DB init failed:", err),
  );

  logSaleorWebhookUrl();

  // Crash loop protection
  const restartCounts = new Map<number, number>();

  const forkWorkers = () => {
    for (let i = 0; i < WORKERS; i++) cluster.fork();
  };

  cluster.on("exit", (worker, code, signal) => {
    const count = (restartCounts.get(worker.id || 0) || 0) + 1;
    restartCounts.set(worker.id || 0, count);

    if (count > MAX_RESTARTS) {
      logger.error(
        `Worker ${worker.process.pid} crashed ${MAX_RESTARTS} times — exiting master`,
      );
      process.exit(1);
    }

    const delay = Math.min(count * RESTART_BACKOFF_MS, 30_000);
    logger.warn(
      `Worker ${worker.process.pid} died [${signal || code}] — restarting in ${delay}ms (attempt ${count}/${MAX_RESTARTS})`,
    );
    setTimeout(forkWorkers, delay);
  });

  // Run DB convergence ONCE in the master BEFORE workers boot. Concurrent
  // CREATE TABLE IF NOT EXISTS across workers races in PostgreSQL (the clause
  // is not race-atomic), producing spurious "relation already exists" noise.
  // We also load secrets in master since background workers run here.
  loadSecretStore()
    .then(() => subscribeSecretInvalidations())
    .then(() => runSelfHeal())
    .catch((err) =>
      logger.warn("[Startup] master initialization failed (continuing):", err as any),
    )
    .finally(() => {
      // Offline-push relay (Rust realtime → web-push): exactly ONE
      // subscriber per deployment lives in the master. Workers must NOT
      // subscribe or every offline message buzzes N times.
      safely(startRealtimePushRelay());
      forkWorkers();
    });
} else {
  process.on("uncaughtException", (err) => {
    logger.error("UNCAUGHT EXCEPTION! Shutting down...", err);
    process.exit(1);
  });

  // Operational errors (dropped DB connection, Redis blip, reset socket)
  // surface as unhandled rejections from fire-and-forget side-effects.
  // Exiting the worker on those converts ONE failed side-effect into full
  // downtime + cold restart, which deepens the incident (death spiral seen
  // in prod: ~10 worker deaths in 3 minutes during a deploy churn). Log and
  // keep serving — every floating promise ALSO goes through safely(), this
  // is only the backstop. uncaughtException still exits (real corruption).
  let rejectionCount = 0;
  let rejectionWindowStart = Date.now();
  process.on("unhandledRejection", (reason) => {
    const now = Date.now();
    if (now - rejectionWindowStart > 60_000) {
      rejectionCount = 0;
      rejectionWindowStart = now;
    }
    rejectionCount += 1;
    logger.error(
      `UNHANDLED REJECTION (worker survives, ${rejectionCount}/min):`,
      reason,
    );
  });

  const startServer = async () => {
    try {
      logger.info("Starting server initialization...");

      if (!IS_PRODUCTION || WORKERS <= 1) {
        ensureSaleorViews().catch((err) =>
          logger.error("Saleor DB init failed:", err),
        );
      }

      // Webhook target banner: master already printed it in cluster mode —
      // workers stay quiet so every (re)start doesn't spam 10 lines × N.
      if (!IS_PRODUCTION || WORKERS <= 1) {
        logSaleorWebhookUrl();
      }

      try {
        const now = await db.execute("SELECT NOW()");
        const ts = (now as any)?.rows?.[0]?.now || now;
        logger.info(`Connected to Postgres! Time: ${ts}`);
      } catch (err) {
        logger.warn("Postgres test query failed", err as any);
      }

      // Cross-worker L1 sync: without a per-process subscription, worker-local
      // LRUs only expire by TTL — pattern invalidations published by worker 1
      // (views cron, Salla-plane webhooks) leave workers 2..N serving stale
      // L1 data until their own TTLs elapse.
      safely(
        Promise.resolve(
          subscribeToInvalidationEvents(),
        ) as Promise<unknown>,
        "cache-invalidations-subscribe",
      );

      // Load DB-backed secrets into the in-memory cache + subscribe to updates.
      // Runs in every worker so each has its own local cache; pub/sub keeps them in sync.
      await loadSecretStore();
      await subscribeSecretInvalidations();

      // Self-heal: converge missing tables/views + verify env, then log a
      // readiness report. In production cluster mode the master already ran
      // the convergence before workers booted, so workers skip it — otherwise
      // 4 concurrent CREATE TABLE IF NOT EXISTS race each other in PostgreSQL.
      // Idempotent — safe on every boot.
      if (!IS_PRODUCTION || WORKERS <= 1) {
        try {
          await runSelfHeal();
        } catch (err) {
          logger.warn("[SelfHeal] boot check failed (continuing):", err as any);
        }
        // Single-process mode (dev / WORKERS=1): no master exists, so the
        // offline-push relay starts here. In clustered production the master
        // owns it and workers skip this branch.
        safely(startRealtimePushRelay());
      }

      const app = createApp();

      const server = http.createServer(app);

      // In-flight request tracking at HTTP level (before Express routing)
      let inflight = 0;
      server.on("request", (_req, res) => {
        inflight++;
        res.on("finish", () => inflight--);
      });

      server.listen(PORT, () => {
        logger.info(`API running on port ${PORT} [${process.env.NODE_ENV}]`);

        // Dynamic shop registry: shops provisioned after boot (hub
        // auto-provisioning) converge here without restarts. Best-effort;
        // provisioning writes through immediately anyway.
        const loadRegistry = () => {
          import("./config/shops.js").then(
            async ({ loadRegistryFromDb }) => {
              const n = await loadRegistryFromDb().catch(() => 0);
              if (n > 0) logger.info(`[Shops] Loaded ${n} runtime shops from registry`);
            },
            () => {},
          );
        };
        loadRegistry();
        const registryTimer = setInterval(loadRegistry, 60_000);
        (registryTimer as unknown as { unref?: () => void }).unref?.();

        const startNodeHealing = () => {
          // Mini-K8s self-healing (worker-1 only). Non-fatal if Docker is
          // unavailable — resolution falls back to static SHOPS_JSON.
          try {
            void import("./services/saleor-supervisor.service.js").then(
              ({ startNodeReconciler }) => startNodeReconciler(),
              () => {},
            );
          } catch {
            // Import-time failure must never block boot.
          }
        };
        // Purge expired rows from jwt_revoked_tokens (Postgres fallback
        // table). Without this, every revocation is a permanent row.
        const startRevocationCleanupCron = () => {
          const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
          const tick = () => {
            void import("./services/secure-token-revocation.service.js").then(
              ({ cleanupExpiredRevocations }) => cleanupExpiredRevocations(),
              () => 0, // Cleanup doesn't matter if the module fails to load
            ).catch(() => 0);
          };
          tick();
          const cleanupTimer = setInterval(tick, SIX_HOURS_MS);
          (cleanupTimer as unknown as { unref?: () => void }).unref?.();
        };
        if (IS_PRODUCTION && WORKERS > 1) {
          if (cluster.worker?.id === 1) {
            startReconciliationCron();
            startViewsRefreshCron();
            startOrderFinalizer();
            startStoriesGcCron();
            startNodeHealing();
            startRevocationCleanupCron();
          }
        } else {
          startReconciliationCron();
          startViewsRefreshCron();
          startOrderFinalizer();
          startStoriesGcCron();
          startNodeHealing();
          startRevocationCleanupCron();
        }

        const shouldRunStartupTasks =
          !cluster.isWorker || cluster.worker?.id === 1;

        if (shouldRunStartupTasks) {
          // Mini-K8s: wire the Saleor node overlay (runtime workers
          // provisioned after boot). Never fatal — static SHOPS_JSON
          // resolution keeps working if the registry table is missing.
          try {
            void import("./services/saleor-supervisor.service.js").then(
              ({ initNodeProvider }) => initNodeProvider(),
              (error: unknown) => {
                logger.warn(
                  `[Supervisor] Node overlay disabled: ${error instanceof Error ? error.message : String(error)}`,
                );
              },
            );
          } catch (error) {
            logger.warn(
              `[Supervisor] Node overlay disabled: ${error instanceof Error ? error.message : String(error)}`,
            );
          }
          // Initialize replica health monitoring
          try {
            const healthMonitor = initializeReplicaHealthMonitor(primaryPool);

            // Register all replicas
            const replicaHosts = (process.env.DB_REPLICA_HOSTS || '').split(',').filter(h => h.trim());
            const replicaPort = parseInt(process.env.DB_REPLICA_PORT || '6432');

            replicaHosts.forEach((host, index) => {
              healthMonitor.registerReplica(host.trim(), replicaPort);

              // Start monitoring lag for each replica
              if (replicaPools[index]) {
                setInterval(async () => {
                  await healthMonitor.checkReplicaLag(`${host.trim()}:${replicaPort}`);
                }, 10000); // Check every 10 seconds
              }
            });

            // Start health monitoring
            healthMonitor.startMonitoring(30000); // Log status every 30s

            logger.info(`[ReplicaHealth] Monitoring ${replicaHosts.length} replicas`);
          } catch (error) {
            logger.error('[ReplicaHealth] Failed to initialize monitoring:', error);
          }

          // Register background tasks in enterprise orchestrator
          initOrchestrator.registerTask({
            name: "cacheWarming",
            execute: warmAllCaches,
            timeoutMs: 120000,
            retries: 2,
            isCritical: false,
          });

          initOrchestrator.registerTask({
            name: "searchIndex",
            execute: initializeSearchIndex,
            timeoutMs: 60000,
            retries: 2,
            isCritical: false,
          });

          initOrchestrator.registerTask({
            name: "shippingBootstrapper",
            execute: startShippingBootstrapper,
            timeoutMs: 30000,
            retries: 5,
            isCritical: false,
          });

          // Run background task sequence
          initOrchestrator.executeStartupSequence().catch(err => {
            logger.error("Background startup tasks failed:", err);
          });
        } else {
          logger.info(
            `Skipping startup warm-up tasks on worker ${cluster.worker?.id ?? "unknown"}`,
          );
        }
      });

      const shutdown = (signal: string) => {
        logger.info(`${signal} received. Draining connections...`);
        stopReconciliationCron();
        stopViewsRefreshCron();
        stopOrderFinalizer();

        // Stop accepting new connections
        server.close(() => {
          logger.info("HTTP server closed.");

          if (userSyncWorker) {
            userSyncWorker.close().catch((err: any) => logger.error('Failed to close user sync worker:', err));
          }

          process.exit(0);
        });

        // Wait for in-flight requests to complete
        const waitForDrain = () => {
          if (inflight > 0) {
            logger.info(`Waiting for ${inflight} in-flight request(s)...`);
            setTimeout(waitForDrain, 500);
          } else {
            process.exit(0);
          }
        };

        // Force exit after 30s
        setTimeout(() => {
          logger.error(
            `Force exit after 30s (${inflight} requests still in-flight)`,
          );
          process.exit(1);
        }, 30_000);

        waitForDrain();
      };

      process.on("SIGTERM", () => shutdown("SIGTERM"));
      process.on("SIGINT", () => shutdown("SIGINT"));
    } catch (err) {
      logger.error("Fatal startup error:", err);
      process.exit(1);
    }
  };

  startServer();
}
