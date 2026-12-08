// src/services/cloudflare-dns.service.ts
//
// Hub auto-subdomains: <slug>.artemify.cloud provisioning via Cloudflare.
// Test seam: injectable fetch (unit tests run fully mocked, no network).
// Absent CLOUDFLARE_API_TOKEN → explicit throw (ops must configure it;
// the approval flow surfaces this as dns_failed, never silent).

import { logger } from "../utils/logger.js";
import { getSecret } from "./secret-store.service.js";

export type DnsFetch = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

export interface DnsRecord {
  id: string;
  name: string;
  type: string;
  content: string;
}

function config() {
  const token = getSecret("CLOUDFLARE_API_TOKEN") || process.env.CLOUDFLARE_API_TOKEN || "";
  const zoneId = getSecret("CLOUDFLARE_ZONE_ID") || process.env.CLOUDFLARE_ZONE_ID || "";
  const baseDomain = (process.env.HUB_BASE_DOMAIN || "artemify.cloud").toLowerCase();
  // Stable CNAME target: must be an A record pointing at this server.
  const target = process.env.HUB_DNS_TARGET || `shops.${baseDomain}`;
  if (!token || !zoneId) {
    throw new Error(
      "Cloudflare DNS not configured (CLOUDFLARE_API_TOKEN / CLOUDFLARE_ZONE_ID). " +
        "Configure them in database app_settings or admin panel to enable auto-subdomains.",
    );
  }
  return { token, zoneId, baseDomain, target };
}

async function cf(
  path: string,
  fetchFn: DnsFetch,
  init?: { method?: string; body?: string },
): Promise<unknown> {
  const { token, zoneId } = config();
  const res = await fetchFn(`https://api.cloudflare.com/client/v4/zones/${zoneId}${path}`, {
    method: init?.method || "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: init?.body,
  });
  const data = (await res.json().catch(() => null)) as {
    success?: boolean;
    errors?: Array<{ message?: string }>;
    result?: unknown;
  } | null;
  if (!res.ok || !data?.success) {
    const detail = data?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
    throw new Error(`Cloudflare API failed: ${detail}`);
  }
  return data.result;
}

export function sanitizeSubdomain(slug: string): string {
  const cleaned = String(slug || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  if (cleaned.length < 3) {
    throw new Error(`Subdomain too short after sanitizing: '${slug}' (min 3 chars a-z0-9-)`);
  }
  return cleaned;
}

/**
 * Create (or confirm) CNAME <slug>.<baseDomain> → HUB_DNS_TARGET.
 * Idempotent: an identical existing record is returned as-is.
 */
export async function ensureSubdomain(
  slug: string,
  fetchFn: DnsFetch = fetch as unknown as DnsFetch,
): Promise<{ fqdn: string; recordId: string }> {
  const { baseDomain, target } = config();
  const name = sanitizeSubdomain(slug);
  const fqdn = `${name}.${baseDomain}`;
  const existing = (await cf(
    `/dns_records?name=${encodeURIComponent(fqdn)}&type=CNAME`,
    fetchFn,
  )) as DnsRecord[];
  const match = (existing || []).find(
    (r) => r.name.toLowerCase() === fqdn && r.content.toLowerCase() === target.toLowerCase(),
  );
  if (match) {
    logger.info(`[DNS] Subdomain exists: ${fqdn} → ${target} (${match.id})`);
    return { fqdn, recordId: match.id };
  }
  const created = (await cf(`/dns_records`, fetchFn, {
    method: "POST",
    body: JSON.stringify({ type: "CNAME", name: fqdn, content: target, proxied: true, ttl: 1 }),
  })) as DnsRecord;
  logger.info(`[DNS] Subdomain created: ${fqdn} → ${target} (${created.id})`);
  return { fqdn, recordId: created.id };
}

/** Remove a previously created auto-subdomain (deprovision path). */
export async function deleteSubdomain(
  fqdn: string,
  fetchFn: DnsFetch = fetch as unknown as DnsFetch,
): Promise<void> {
  const existing = (await cf(
    `/dns_records?name=${encodeURIComponent(fqdn.toLowerCase())}&type=CNAME`,
    fetchFn,
  )) as DnsRecord[];
  for (const r of existing || []) {
    await cf(`/dns_records/${r.id}`, fetchFn, { method: "DELETE" });
    logger.info(`[DNS] Subdomain deleted: ${r.name} (${r.id})`);
  }
}
