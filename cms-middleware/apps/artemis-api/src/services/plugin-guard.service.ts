/**
 * plugin-guard.service.ts — client for the Rust plugin-guard HTTP service.
 *
 * The guard runs at plugin-publish time (admin-only path).
 * Users never pay this cost — it's a pipeline gate, not a per-request filter.
 *
 * Service URL: http://plugin-guard:3200  (Docker network)
 * Env override: PLUGIN_GUARD_URL
 *
 * Fallback policy (PLUGIN_GUARD_STRICT=false, default):
 *   If the guard service is unreachable, log a warning and ALLOW the plugin
 *   (avoids blocking admin workflows during rollout).
 * Strict mode (PLUGIN_GUARD_STRICT=true):
 *   Guard unavailability = reject. Use in production after guard is stable.
 */

import { logger } from '../config/logger.js';

// ── types (mirror Rust ScanReport) ─────────────────────────────────────────

export type GuardSeverity = 'critical' | 'high' | 'medium' | 'info';
export type GuardVerdict  = 'approved' | 'flagged' | 'blocked';

export interface GuardViolation {
  rule_id: string;
  description: string;
  severity: GuardSeverity;
  line: number;
  col: number;
  snippet: string;
}

export interface ScanReport {
  verdict: GuardVerdict;
  score: number;
  violations: GuardViolation[];
  code_hash: string;
  lines_scanned: number;
  bytes_scanned: number;
}

export interface GuardResponse {
  success: boolean;
  approved: boolean;
  report: ScanReport;
}

// ── config ──────────────────────────────────────────────────────────────────

const GUARD_URL  = (process.env.PLUGIN_GUARD_URL  || 'http://plugin-guard:3200').replace(/\/$/, '');
const STRICT     = process.env.PLUGIN_GUARD_STRICT === 'true';
const TIMEOUT_MS = 8_000;

// ── service ─────────────────────────────────────────────────────────────────

/**
 * Scan a plugin's JS code before it's stored in the feed CMS.
 *
 * Returns `{ approved: true, report }` on success.
 * Returns `{ approved: false, report }` if the guard blocks the plugin.
 * Returns `{ approved: true/false, report: null }` if the guard is unreachable
 *   (behaviour depends on PLUGIN_GUARD_STRICT env flag).
 */
export async function scanPluginCode(
  code: string,
  slug?: string,
): Promise<{ approved: boolean; report: ScanReport | null; error?: string }> {
  // Empty code — reject immediately
  if (!code || !code.trim()) {
    return {
      approved: false,
      report: null,
      error: 'Plugin code is empty',
    };
  }

  let resp: Response;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    resp = await fetch(`${GUARD_URL}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, slug }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
  } catch (err: any) {
    const msg = `plugin-guard unreachable: ${err?.message ?? err}`;
    logger.warn({ slug, url: GUARD_URL }, msg);

    if (STRICT) {
      return { approved: false, report: null, error: msg };
    }
    // Permissive fallback — log and continue
    logger.warn({ slug }, 'PLUGIN_GUARD_STRICT=false → allowing plugin despite guard being down');
    return { approved: true, report: null, error: msg };
  }

  let body: GuardResponse;
  try {
    body = await resp.json() as GuardResponse;
  } catch {
    const error = 'plugin-guard returned invalid JSON';
    logger.error({ slug, status: resp.status }, error);
    return STRICT
      ? { approved: false, report: null, error }
      : { approved: true, report: null, error };
  }

  if (!body.success) {
    return { approved: false, report: body.report ?? null, error: 'guard scan failed' };
  }

  if (!body.approved) {
    const topViolations = (body.report?.violations ?? [])
      .filter((v) => v.severity === 'critical' || v.severity === 'high')
      .slice(0, 3)
      .map((v) => `[${v.severity.toUpperCase()}] ${v.rule_id}: ${v.description}`)
      .join('; ');

    logger.warn(
      { slug, score: body.report?.score, violations: body.report?.violations?.length },
      `plugin BLOCKED: ${topViolations}`,
    );
  } else if (body.report?.score > 0) {
    logger.info(
      { slug, score: body.report.score, verdict: body.report.verdict },
      'plugin approved with warnings',
    );
  }

  return { approved: body.approved, report: body.report };
}

/**
 * Quick health probe for the guard service.
 * Returns true if the service is reachable.
 */
export async function isGuardHealthy(): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 2_000);
    const r = await fetch(`${GUARD_URL}/health`, { signal: ctrl.signal });
    return r.ok;
  } catch {
    return false;
  }
}
