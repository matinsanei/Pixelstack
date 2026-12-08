// src/services/hub-provision.service.ts
//
// Hub → shop pipeline: DNS (auto-subdomain via Cloudflare, or custom-domain
// CNAME verify) → Saleor node ensure → application active.
// Long-running (minutes) — callers run it in background and poll status.
// Every failure lands in lastError with status failed/dns (retryable);
// nothing half-provisions silently.

import { promises as dns } from "dns";
import { eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { hubApplications } from "../db/schema.js";
import { getShop } from "../config/shops.js";
import { ensureSaleorNode } from "./saleor-supervisor.service.js";
import { ensureSubdomain } from "./cloudflare-dns.service.js";
import { logger } from "../utils/logger.js";

function dnsTarget(): string {
  const base = (process.env.HUB_BASE_DOMAIN || "artemify.cloud").toLowerCase();
  return (process.env.HUB_DNS_TARGET || `shops.${base}`).toLowerCase();
}

async function setStatus(
  id: string,
  patch: Partial<{ status: "pending" | "dns" | "provisioning" | "active" | "rejected" | "failed"; lastError: string | null; assignedSubdomain: string | null }>,
): Promise<void> {
  await db
    .update(hubApplications)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(hubApplications.id, id));
}

/** Custom domain must CNAME to our HUB_DNS_TARGET (else we can't serve TLS/traffic). */
export async function verifyCustomDomain(domain: string): Promise<void> {
  const target = dnsTarget();
  let cnames: string[] = [];
  try {
    cnames = (await dns.resolveCname(domain.toLowerCase())).map((c) =>
      c.toLowerCase().replace(/\.$/, ""),
    );
  } catch (error) {
    throw new Error(
      `DNS not ready for '${domain}': set CNAME → ${target}, then retry approve. (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  if (!cnames.includes(target)) {
    throw new Error(
      `DNS mismatch for '${domain}': CNAME is [${cnames.join(", ") || "none"}], expected → ${target}.`,
    );
  }
}

export interface ApproveResult {
  applicationId: string;
  shopId: string;
  status: string;
  address: string;
  indexable: boolean;
}

export interface ApproveDeps {
  verifyDomain?: (domain: string) => Promise<void>;
  ensureSubdomain?: (slug: string) => Promise<{ fqdn: string; recordId: string }>;
  ensureNode?: (shopId: string) => Promise<unknown>;
}

export async function approveApplication(
  applicationId: string,
  decidedBy?: string,
  deps: ApproveDeps = {},
): Promise<ApproveResult> {
  const verifyDomain = deps.verifyDomain ?? verifyCustomDomain;
  const createSubdomain = deps.ensureSubdomain ?? ensureSubdomain;
  const ensureNode = deps.ensureNode ?? ensureSaleorNode;
  const [app] = await db
    .select()
    .from(hubApplications)
    .where(eq(hubApplications.id, applicationId))
    .limit(1);
  if (!app) throw new Error(`Application not found: ${applicationId}`);
  if (app.status === "active") {
    return {
      applicationId: app.id,
      shopId: app.slug,
      status: "active",
      address: app.domain || app.assignedSubdomain || app.slug,
      indexable: !!app.domain,
    };
  }
  if (app.status === "rejected") {
    throw new Error(`Application was rejected (${app.rejectReason || "no reason"}) — reset it before approving.`);
  }

  // The Saleor node needs a registered shop id (engine/channel/secrets).
  const shop = getShop(app.slug);
  if (!shop) {
    throw new Error(
      `Shop id '${app.slug}' is not in SHOPS_JSON — register it (id, channelSlug, domains, secrets) first, then approve again.`,
    );
  }

  // 1. DNS.
  await setStatus(app.id, { status: "dns", lastError: null });
  let address: string;
  let indexable: boolean;
  if (app.domain) {
    await verifyDomain(app.domain);
    address = app.domain.toLowerCase();
    indexable = true; // own domain: owner accepts indexing risk
  } else {
    const { fqdn } = await createSubdomain(app.slug);
    await setStatus(app.id, { assignedSubdomain: fqdn });
    address = fqdn;
    indexable = false; // auto-subdomain: NOINDEX, operator takes no SEO risk
  }

  // 2. Saleor worker (minutes: DB + migrations + health gate).
  await setStatus(app.id, { status: "provisioning", lastError: null });
  await ensureNode(shop.id);

  // 2b. Starter homepage (idempotent, never overwrites — best-effort so a
  // CMS hiccup can't fail an otherwise-live shop; retry from Admin panel).
  try {
    const { seedShopHomepage } = await import("./cms-template.service.js");
    await seedShopHomepage(shop.id);
  } catch (error) {
    logger.warn(`[Hub] Homepage seed degraded for '${shop.id}': ${error instanceof Error ? error.message : String(error)}`);
  }

  // 3. Done.
  await setStatus(app.id, { status: "active", lastError: null });
  // decided_by is a uuid FK — never write garbage (a malformed id would
  // 500 the whole approval at the finish line; found by test).
  if (
    decidedBy &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decidedBy)
  ) {
    await db
      .update(hubApplications)
      .set({ decidedBy, updatedAt: new Date() })
      .where(eq(hubApplications.id, app.id));
  }
  logger.info(`[Hub] Shop live: ${shop.id} → ${address} (indexable=${indexable})`);
  return { applicationId: app.id, shopId: shop.id, status: "active", address, indexable };
}

export async function failApplication(id: string, message: string): Promise<void> {
  await setStatus(id, { status: "failed", lastError: message.slice(0, 2000) });
}
