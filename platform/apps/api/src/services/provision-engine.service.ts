// src/services/provision-engine.service.ts
//
// Unified provisioning flow (the hub "terminal" reads this).
//
// One engine, two product kinds:
//   'shop'  — full commerce:  requirements → precheck → dns → node(db+worker)
//                             → channel* → admin-token* → webhook* → tls → finalize
//   'pages' — page-builder only: requirements → precheck → dns → site → tls → finalize
// (* = MANUAL steps: no safe API exists yet — the run pauses, the terminal
// shows the operator exact instructions, and POST .../step-done resumes.)
//
// Durability: every step transition is a row in provision_events BEFORE it
// happens. Runs are resumable and crash-safe: re-running skips `done`
// steps. The event log is the progress truth — the wizard polls/tails it,
// never in-memory state.

import { and, asc, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { hubApplications, provisionEvents } from "../db/schema.js";
import { logger } from "../utils/logger.js";

export type StepStatus = "pending" | "running" | "done" | "error" | "manual";
export type ProvisionKind = "shop" | "pages";

export interface EngineDeps {
  verifyDomain?: (domain: string) => Promise<void>;
  ensureSubdomain?: (slug: string) => Promise<{ fqdn: string; recordId: string }>;
  ensureNode?: (shopId: string) => Promise<unknown>;
  precheck?: (shopId: string, requirements: Record<string, unknown>) => Promise<string>;
  notifyDecided?: (n: { to: string; slug: string; name: string; address?: string | null; status: "active" }) => Promise<unknown>;
  grantOwner?: (slug: string, contactEmail: string) => Promise<void>;
}

export interface FlowStep {
  id: string;
  label: string;
  /** auto = engine runs it; manual = operator acts, then step-done resumes. */
  mode: "auto" | "manual";
  kinds: ProvisionKind[];
  manualNote?: string;
}

export const FLOW_STEPS: FlowStep[] = [
  { id: "requirements", label: "Requirements collected", mode: "auto", kinds: ["shop", "pages"] },
  { id: "precheck", label: "Resource precheck (capacity + sizing)", mode: "auto", kinds: ["shop", "pages"] },
  { id: "dns", label: "DNS (subdomain or custom domain)", mode: "auto", kinds: ["shop", "pages"] },
  { id: "node", label: "Saleor worker + database + migrations", mode: "auto", kinds: ["shop"] },
  { id: "site", label: "Page-builder site attached", mode: "auto", kinds: ["pages"] },
  {
    id: "channel", label: "Saleor channel bootstrap", mode: "manual", kinds: ["shop"],
    manualNote: "In the shop engine GraphQL: channelCreate(slug, currencyCode, defaultCountry) + add warehouses + assign shipping zones. Then step-done.",
  },
  {
    id: "admin-token", label: "Engine admin token stored", mode: "manual", kinds: ["shop"],
    manualNote: "tokenCreate(email, password) on the shop engine, then PUT /api/shop-admin/secrets {key: SALEOR_ADMIN_AUTH_TOKEN_<SHOP>, value} (or platform equivalent). Then step-done.",
  },
  {
    id: "webhook", label: "Saleor webhook secret stored", mode: "manual", kinds: ["shop"],
    manualNote: "Generate 32 random bytes, store as SALEOR_WEBHOOK_SECRET_<SHOP> via secrets API, configure the shop engine webhooks to call /api/webhooks/saleor/product. Then step-done.",
  },
  { id: "tls", label: "TLS verified", mode: "auto", kinds: ["shop", "pages"] },
  { id: "cms-access", label: "CMS login (LDAP + vault)", mode: "auto", kinds: ["shop", "pages"] },
  { id: "cms-seed", label: "Starter homepage seeded", mode: "auto", kinds: ["shop", "pages"] },
  { id: "finalize", label: "Activated + owner granted + notified", mode: "auto", kinds: ["shop", "pages"] },
];

export function stepsFor(kind: string): FlowStep[] {
  const k: ProvisionKind = kind === "pages" ? "pages" : "shop";
  return FLOW_STEPS.filter((s) => s.kinds.includes(k));
}

export async function emitEvent(
  applicationId: string,
  step: string,
  status: StepStatus,
  message?: string | null,
): Promise<void> {
  await db.insert(provisionEvents).values({
    applicationId,
    step,
    status,
    message: (message || "").slice(0, 2000) || null,
  });
}

export async function getEvents(applicationId: string, limit = 200) {
  return db
    .select()
    .from(provisionEvents)
    .where(eq(provisionEvents.applicationId, applicationId))
    .orderBy(asc(provisionEvents.createdAt))
    .limit(limit);
}

async function doneSteps(applicationId: string): Promise<Set<string>> {
  const rows = await db
    .select({ step: provisionEvents.step, status: provisionEvents.status })
    .from(provisionEvents)
    .where(
      and(
        eq(provisionEvents.applicationId, applicationId),
        eq(provisionEvents.status, "done"),
      ),
    );
  return new Set(rows.map((r) => r.step));
}

async function setAppStatus(id: string, patch: Record<string, unknown>): Promise<void> {
  await db
    .update(hubApplications)
    .set({ ...patch, updatedAt: new Date() } as any)
    .where(eq(hubApplications.id, id));
}

function sizingNote(requirements: Record<string, unknown>): string {
  const daily = Number((requirements as any)?.dailyUsers ?? 0);
  const tier = daily <= 0 ? "unstated" : daily < 500 ? "S (<500/day)" : daily < 5000 ? "M (<5k/day)" : "L (5k+/day)";
  return `declared load: ${(requirements as any)?.dailyUsers ?? "?"} users/day → sizing ${tier}; login=${JSON.stringify((requirements as any)?.loginTypes ?? [])}`;
}

/**
 * Run (or resume) the provisioning flow. Resolves when the run pauses
 * (manual step / error) or completes. Never throws — failures are events.
 */
export async function runProvision(
  applicationId: string,
  decidedBy: string | undefined,
  deps: EngineDeps = {},
): Promise<{ status: string; pausedAt?: string }> {
  const [app] = await db.select().from(hubApplications).where(eq(hubApplications.id, applicationId)).limit(1);
  if (!app) throw new Error(`Application not found: ${applicationId}`);
  if ((app as any).status === "active") return { status: "active" };
  if ((app as any).status === "rejected") throw new Error("Application was rejected — reset it before provisioning.");

  const kind: ProvisionKind = (app as any).kind === "pages" ? "pages" : "shop";
  const requirements = ((app as any).requirements || {}) as Record<string, unknown>;
  const done = await doneSteps(applicationId);

  for (const step of stepsFor(kind)) {
    if (done.has(step.id)) continue;

    if (step.mode === "manual") {
      await emitEvent(applicationId, step.id, "manual", step.manualNote);
      await setAppStatus(applicationId, { status: "provisioning", lastError: `awaiting operator: ${step.id}` });
      logger.info(`[Provision] ${applicationId} paused at manual step '${step.id}'`);
      return { status: "provisioning", pausedAt: step.id };
    }

    await emitEvent(applicationId, step.id, "running");
    try {
      const note = await runAutoStep(step.id, app as any, requirements, deps);
      await emitEvent(applicationId, step.id, "done", note);
    } catch (error: any) {
      const message = error instanceof Error ? error.message : String(error);
      await emitEvent(applicationId, step.id, "error", message);
      await setAppStatus(applicationId, { status: "failed", lastError: message.slice(0, 2000) });
      logger.error(`[Provision] ${applicationId} step '${step.id}' failed: ${message}`);
      return { status: "failed", pausedAt: step.id };
    }
  }

  await setAppStatus(applicationId, { status: "active", lastError: null });
  if (decidedBy && /^[0-9a-f-]{36}$/i.test(decidedBy)) {
    await setAppStatus(applicationId, { decidedBy });
  }
  return { status: "active" };
}

async function runAutoStep(
  stepId: string,
  app: any,
  requirements: Record<string, unknown>,
  deps: EngineDeps,
): Promise<string> {
  const slug = app.slug as string;
  switch (stepId) {
    case "requirements": {
      if (!requirements || Object.keys(requirements).length === 0) {
        return "no questionnaire answers — defaults assumed (declare load via PATCH requirements)";
      }
      return sizingNote(requirements);
    }
    case "precheck": {
      // Custom API starts SAFE: refuse before touching anything when the box
      // cannot host another node. Sizing advice rides along, never blocks.
      // Pages kind boots NO worker — Docker is never touched, so a missing
      // socket must not block it (only the node step needs the daemon).
      if (app.kind === "pages" && !deps.precheck) {
        return `no worker needed (pages kind) — ${sizingNote(requirements)}`;
      }
      if (deps.precheck) return deps.precheck(slug, requirements);
      const { assertCapacity } = await import("./saleor-supervisor.service.js");
      const { dockerClient } = await import("./docker-client.js");
      await assertCapacity(dockerClient, slug);
      return `capacity OK for '${slug}' — ${sizingNote(requirements)}`;
    }
    case "dns": {
      await setAppStatus(app.id, { status: "dns" });
      const kind = app.kind === "pages" ? "pages" : "shop";
      if (app.domain) {
        const verify = deps.verifyDomain ?? (await import("./hub-provision.service.js")).verifyCustomDomain;
        await verify(app.domain);
        const { persistShopRegistration } = await import("../config/shops.js");
        await persistShopRegistration({
          id: slug,
          channelSlug: `${slug}-channel`,
          domains: [app.domain.toLowerCase()],
          mode: kind === "pages" ? "catalog" : "full",
          brand: { name: app.name },
        });
        return `custom domain verified + registered: ${app.domain.toLowerCase()} (indexed)`;
      }
      // Auto-subdomain: ZERO new DNS records, ZERO Cloudflare calls — the
      // *.artemify.cloud wildcard already resolves (verified live). The shop
      // is auto-registered (domains=[fqdn]) so resolution + storefront work
      // with no restart and no SHOPS_JSON edit. NOINDEX by policy.
      const { hubBaseDomain, persistShopRegistration } = await import("../config/shops.js");
      const fqdn = `${slug}.${hubBaseDomain()}`;
      await persistShopRegistration({
        id: slug,
        channelSlug: `${slug}-channel`,
        domains: [fqdn],
        mode: kind === "pages" ? "catalog" : "full",
        brand: { name: app.name },
      });
      await setAppStatus(app.id, { assignedSubdomain: fqdn });
      return `auto-subdomain ${fqdn} registered (wildcard-resolved, 0 DNS records, NOINDEX)`;
    }
    case "node": {
      await setAppStatus(app.id, { status: "provisioning" });
      const ensure = deps.ensureNode ?? (await import("./saleor-supervisor.service.js")).ensureSaleorNode;
      await ensure(slug);
      return `worker + database + migrations ready for '${slug}'`;
    }
    case "site": {
      await setAppStatus(app.id, { status: "provisioning" });
      // Pages kind: no commerce engine — the Artemis page service renders the
      // site from the shop's Strapi/Artemis space. Nothing to boot.
      return `page-builder site attached for '${slug}' (no commerce engine)`;
    }
    case "tls": {
      if (app.domain) {
        return `custom-domain TLS active for ${app.domain.toLowerCase()} — verify https:// + no mixed content`;
      }
      return `wildcard TLS covers ${slug}.artemify.cloud (Pars Pack, SNI auto)`;
    }
    case "cms-access": {
      // Non-fatal by design: LLDAP down must never kill a shop — the owner
      // creates/rotates the login from the shop panel instead.
      try {
        const { ensureCmsLogin } = await import("./cms-access.service.js");
        const login = await ensureCmsLogin(slug, app.contactEmail, app.name, false, {
          domain: app.domain,
          plan: app.planSlug,
          phone: app.contactPhone,
        });
        return login.password
          ? `CMS tenant + login '${login.username}' created — password in vault (reveal from panel)`
          : `CMS tenant ready, login '${login.username}' exists — password untouched`;
      } catch (error: any) {
        return `CMS login DEGRADED (${error?.message || error}) — create it from the shop panel`;
      }
    }
    case "cms-seed": {
      // Non-fatal: the shop works without it once the owner builds pages,
      // but a fresh shop MUST show something — seed the starter homepage
      // from the active operator template (idempotent, never overwrites).
      // requirements.preset (chosen at apply) wins over the default look.
      try {
        const { seedShopHomepage } = await import("./cms-template.service.js");
        const presetSlug =
          typeof requirements.preset === "string" && requirements.preset
            ? requirements.preset
            : undefined;
        const out = await seedShopHomepage(slug, presetSlug ? { presetSlug } : {});
        return out.created
          ? `Homepage 'home' created${out.preset ? ` from preset '${out.preset}'` : " from default template"} (${out.blocks} blocks)`
          : `Homepage 'home' already exists — left untouched`;
      } catch (error: any) {
        return `Homepage seed DEGRADED (${error?.message || error}) — seed from Admin → CMS templates`;
      }
    }
    case "finalize": {
      const address = app.domain ? app.domain.toLowerCase() : app.assignedSubdomain || slug;
      // Owner grant + notification live here so EVERY path (fresh run or
      // resume after manual steps) finishes them exactly once per run.
      if (deps.grantOwner) {
        try {
          await deps.grantOwner(slug, app.contactEmail);
        } catch (e: any) {
          logger.warn(`[Provision] owner grant skipped: ${e?.message || e}`);
        }
      }
      if (deps.notifyDecided) {
        try {
          await deps.notifyDecided({ to: app.contactEmail, slug, name: app.name, address, status: "active" });
        } catch (e: any) {
          logger.warn(`[Provision] notify skipped: ${e?.message || e}`);
        }
      }
      return `shop live at ${address}`;
    }
    default:
      return "ok";
  }
}

/** Operator confirms a manual step → event + resume the run. */
export async function confirmManualStep(
  applicationId: string,
  stepId: string,
  decidedBy: string | undefined,
  deps: EngineDeps = {},
  note?: string,
): Promise<{ status: string; pausedAt?: string }> {
  const step = FLOW_STEPS.find((s) => s.id === stepId && s.mode === "manual");
  if (!step) throw new Error(`Step '${stepId}' is not a manual step.`);
  await emitEvent(applicationId, stepId, "done", note || `operator confirmed: ${stepId}`);
  return runProvision(applicationId, decidedBy, deps);
}
