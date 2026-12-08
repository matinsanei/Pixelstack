/**
 * @fileoverview Feed CMS routes — mini content layer for feed plugins
 * @module routes/feed-cms
 *
 * Mounted at /api/feed (see app.ts), BEHIND the global requireArtemisSession
 * gate: browser callers need the SSO session cookie, server-to-server
 * callers (custom-api Layout Enricher) pass x-api-key. Route-level gates
 * below add the real authorization (admin / owner-scoped drafts).
 *
 * Public reads (feed + builder gallery + AI):
 *   GET /plugins            published plugins, flat order
 *   GET /plugins/:slug      one plugin (any status)
 *   GET /plugins/:slug/schema
 *   GET /plugins/:slug/versions   immutable history
 *   GET /ai-manifest        compact AI context (published only)
 *   GET /templates          published preset bundles
 *
 * Admin mutations (SSO admin, same gate as /api/admin):
 *   POST   /plugins                 upsert (schema self-validated)
 *   PATCH  /plugins/:slug/position  { after_slug? } — fractional reorder
 *   PATCH  /plugins/:slug/status    { status }
 *   POST   /plugins/:slug/publish   { code_hash } — immutable snapshot
 *   POST   /templates               upsert (stack validated)
 *
 * Builder drafts (SSO session, owner-scoped — hub handoff writes here):
 *   POST /drafts / GET /drafts/:id / PUT /drafts/:id/stack / POST /drafts/:id/status
 */

import { Router } from 'express';
import { logger } from '../config/logger.js';
import { requireRoleAdmin } from '../middleware/identity.js';
import { requireArtemisSession } from '../middleware/artemis-session.js';
import { scanPluginCode } from '../services/plugin-guard.service.js';
import {
  SLUG_RE,
  buildAiManifest,
  createDraft,
  getDraft,
  getPlugin,
  listAllPlugins,
  listPluginVersions,
  listPublishedPlugins,
  listTemplates,
  publishPluginVersion,
  rebalancePositions,
  reorderPosition,
  setDraftStatus,
  setPluginPosition,
  setPluginStatus,
  updateDraftStack,
  upsertPlugin,
  upsertTemplate,
  validateDraftStack,
  validatePluginSchema,
  type FeedDraftStackItem,
  type FeedPluginSchema,
  type FeedPluginStatus,
} from '../services/feed-cms.service.js';

export const feedCmsRouter: Router = Router();

function draftOwner(req: any): string {
  return req.owner?.id ?? req.artemisSession?.email ?? 'admin';
}

// ---------------------------------------------------------------- reads

feedCmsRouter.get('/plugins', async (_req, res) => {
  try {
    const plugins = await listPublishedPlugins();
    return res.json({ success: true, plugins, total: plugins.length });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list feed plugins');
    return res.status(500).json({ error: 'Failed to list feed plugins' });
  }
});

// Server-to-server ownership probe (x-api-key): custom-api validates a
// post's pluginStack against feed_plugins before accepting the reference.
// Returns metadata only — never code, never the schema internals.
feedCmsRouter.get('/plugins/ownership', async (req, res) => {
  try {
    const slug = String(req.query.slug ?? '');
    if (!SLUG_RE.test(slug)) {
      return res.status(400).json({ error: 'bad slug (lowercase alphanumerics + dashes)' });
    }
    const plugin = await getPlugin(slug);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({
      success: true,
      plugin: {
        slug: plugin.slug,
        owner: plugin.owner,
        status: plugin.status,
        live_version: plugin.live_version,
        name: plugin.name,
      },
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to probe feed plugin ownership');
    return res.status(500).json({ error: 'Failed to probe plugin ownership' });
  }
});

feedCmsRouter.get('/plugins/:slug/versions', async (req, res) => {
  try {
    const versions = await listPluginVersions(req.params.slug);
    return res.json({ success: true, versions });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list feed plugin versions');
    return res.status(500).json({ error: 'Failed to list versions' });
  }
});

feedCmsRouter.get('/plugins/:slug/schema', async (req, res) => {
  try {
    const plugin = await getPlugin(req.params.slug);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({ success: true, slug: plugin.slug, schema: plugin.schema, peek: plugin.peek });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get feed plugin schema');
    return res.status(500).json({ error: 'Failed to get schema' });
  }
});

feedCmsRouter.get('/plugins/:slug', async (req, res) => {
  try {
    const plugin = await getPlugin(req.params.slug);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({ success: true, plugin });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get feed plugin');
    return res.status(500).json({ error: 'Failed to get plugin' });
  }
});

feedCmsRouter.get('/ai-manifest', async (_req, res) => {
  try {
    const plugins = await listPublishedPlugins();
    return res.json({ success: true, manifest: buildAiManifest(plugins) });
  } catch (error: any) {
    logger.error({ error }, 'Failed to build AI manifest');
    return res.status(500).json({ error: 'Failed to build AI manifest' });
  }
});

feedCmsRouter.get('/templates', async (_req, res) => {
  try {
    const templates = await listTemplates();
    return res.json({ success: true, templates });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list feed templates');
    return res.status(500).json({ error: 'Failed to list templates' });
  }
});

// ------------------------------------------------------- admin mutations

feedCmsRouter.post('/plugins', requireRoleAdmin, async (req: any, res) => {
  try {
    const { slug, name, description, status, position, component_id, schema, peek, code } = req.body ?? {};
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) {
      return res.status(400).json({ error: 'bad slug (lowercase alphanumerics + dashes)' });
    }
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'name is required' });
    }
    if (typeof component_id !== 'string' || !component_id.trim()) {
      return res.status(400).json({ error: 'component_id is required' });
    }
    const schemaErrors = validatePluginSchema(schema);
    if (schemaErrors.length) {
      return res.status(400).json({ error: 'invalid schema', details: schemaErrors });
    }
    if (status !== undefined && !['draft', 'published', 'deprecated'].includes(status)) {
      return res.status(400).json({ error: 'bad status' });
    }

    // ── Security scan (plugin-guard) ──────────────────────────────────────
    // `code` is the transpiled JS source submitted with the plugin.
    // If code is provided, it MUST pass the guard before we store anything.
    if (typeof code === 'string' && code.trim()) {
      const { approved, report, error: scanError } = await scanPluginCode(code, slug);
      if (!approved) {
        const topViolations = (report?.violations ?? [])
          .filter((v: any) => v.severity === 'critical' || v.severity === 'high')
          .slice(0, 5)
          .map((v: any) => `${v.rule_id}: ${v.description}`);
        return res.status(422).json({
          error: 'Plugin code rejected by security scanner',
          scan_score: report?.score ?? null,
          scan_violations: topViolations,
          scan_error: scanError ?? undefined,
        });
      }
      // Attach scan metadata for audit trail
      if (report) {
        logger.info(
          { slug, score: report.score, verdict: report.verdict, hash: report.code_hash },
          'plugin-guard approved plugin',
        );
      }
    }
    // ─────────────────────────────────────────────────────────────────────

    const plugin = await upsertPlugin(
      {
        slug,
        name: name.trim(),
        description,
        status: status as FeedPluginStatus | undefined,
        position,
        component_id: component_id.trim(),
        schema: schema as FeedPluginSchema,
        peek,
      },
      draftOwner(req),
    );
    return res.json({ success: true, plugin });
  } catch (error: any) {
    logger.error({ error }, 'Failed to upsert feed plugin');
    return res.status(500).json({ error: 'Failed to upsert plugin' });
  }
});

/**
 * PATCH /plugins/:slug/position { after_slug?: string | null }
 * Move slug right after after_slug (null = front). Single-row fractional
 * update; auto-rebalances all rows when the gap runs out.
 */
feedCmsRouter.patch('/plugins/:slug/position', requireRoleAdmin, async (req, res) => {
  try {
    const { slug } = req.params;
    const afterSlug: string | null = req.body?.after_slug ?? null;
    const all = await listAllPlugins();
    const target = all.find((p) => p.slug === slug);
    if (!target) return res.status(404).json({ error: 'Plugin not found' });
    const rest = all.filter((p) => p.slug !== slug);
    let idx = -1;
    if (afterSlug !== null) {
      idx = rest.findIndex((p) => p.slug === afterSlug);
      if (idx < 0) return res.status(400).json({ error: 'after_slug not found' });
    }
    const prev = idx < 0 ? null : rest[idx].position;
    const next = idx + 1 >= rest.length ? null : rest[idx + 1].position;
    const pos = reorderPosition(prev, next);
    if (pos === null) {
      // Gap exhausted — re-space everything, then place.
      const order = [...rest.slice(0, idx + 1).map((p) => p.slug), slug, ...rest.slice(idx + 1).map((p) => p.slug)];
      const balanced = rebalancePositions(order);
      for (const [s, p] of balanced) await setPluginPosition(s, p);
      const plugin = await getPlugin(slug);
      return res.json({ success: true, plugin, rebalanced: true });
    }
    const plugin = await setPluginPosition(slug, pos);
    return res.json({ success: true, plugin, rebalanced: false });
  } catch (error: any) {
    logger.error({ error }, 'Failed to reorder feed plugin');
    return res.status(500).json({ error: 'Failed to reorder plugin' });
  }
});

feedCmsRouter.patch('/plugins/:slug/status', requireRoleAdmin, async (req, res) => {
  try {
    const { status } = req.body ?? {};
    if (!['draft', 'published', 'deprecated'].includes(status)) {
      return res.status(400).json({ error: 'bad status' });
    }
    const plugin = await setPluginStatus(req.params.slug, status);
    if (!plugin) return res.status(404).json({ error: 'Plugin not found' });
    return res.json({ success: true, plugin });
  } catch (error: any) {
    logger.error({ error }, 'Failed to set feed plugin status');
    return res.status(500).json({ error: 'Failed to set status' });
  }
});

feedCmsRouter.post('/plugins/:slug/publish', requireRoleAdmin, async (req, res) => {
  try {
    const { code_hash } = req.body ?? {};
    if (typeof code_hash !== 'string' || !/^[0-9a-f]{64}$/.test(code_hash)) {
      return res.status(400).json({ error: 'code_hash must be a sha256 hex string' });
    }
    const version = await publishPluginVersion(req.params.slug, code_hash);
    return res.json({ success: true, version });
  } catch (error: any) {
    const msg = error?.message ?? 'Failed to publish version';
    const code = msg.startsWith('unknown plugin') ? 404 : 500;
    logger.error({ error }, 'Failed to publish feed plugin version');
    return res.status(code).json({ error: msg });
  }
});

feedCmsRouter.post('/templates', requireRoleAdmin, async (req: any, res) => {
  try {
    const { slug, name, stack, position } = req.body ?? {};
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) {
      return res.status(400).json({ error: 'bad slug' });
    }
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'name is required' });
    }
    const plugins = await listPublishedPlugins();
    const bySlug = new Map(plugins.map((p) => [p.slug, p.schema]));
    const stackErrors = validateDraftStack(stack, (s) => bySlug.get(s) ?? null);
    if (stackErrors.length) {
      return res.status(400).json({ error: 'invalid stack', details: stackErrors });
    }
    const template = await upsertTemplate(slug, name.trim(), stack as FeedDraftStackItem[], position);
    return res.json({ success: true, template });
  } catch (error: any) {
    logger.error({ error }, 'Failed to upsert feed template');
    return res.status(500).json({ error: 'Failed to upsert template' });
  }
});

// ---------------------------------------------------------------- drafts

feedCmsRouter.post('/drafts', requireArtemisSession, async (req: any, res) => {
  try {
    const owner = draftOwner(req);
    const intent = req.body?.intent ?? {};
    const stack = req.body?.stack ?? [];
    if (typeof intent !== 'object' || Array.isArray(intent) || intent === null) {
      return res.status(400).json({ error: 'intent must be an object' });
    }
    if (stack.length) {
      const plugins = await listPublishedPlugins();
      const bySlug = new Map(plugins.map((p) => [p.slug, p.schema]));
      const stackErrors = validateDraftStack(stack, (s) => bySlug.get(s) ?? null);
      if (stackErrors.length) {
        return res.status(400).json({ error: 'invalid stack', details: stackErrors });
      }
    }
    const draft = await createDraft(owner, intent, stack);
    return res.json({ success: true, draft });
  } catch (error: any) {
    logger.error({ error }, 'Failed to create feed draft');
    return res.status(500).json({ error: 'Failed to create draft' });
  }
});

feedCmsRouter.get('/drafts/:id', requireArtemisSession, async (req: any, res) => {
  try {
    const draft = await getDraft(req.params.id, draftOwner(req));
    if (!draft) return res.status(404).json({ error: 'Draft not found' });
    return res.json({ success: true, draft });
  } catch (error: any) {
    logger.error({ error }, 'Failed to get feed draft');
    return res.status(500).json({ error: 'Failed to get draft' });
  }
});

feedCmsRouter.put('/drafts/:id/stack', requireArtemisSession, async (req: any, res) => {
  try {
    const { stack } = req.body ?? {};
    const plugins = await listPublishedPlugins();
    const bySlug = new Map(plugins.map((p) => [p.slug, p.schema]));
    const stackErrors = validateDraftStack(stack, (s) => bySlug.get(s) ?? null);
    if (stackErrors.length) {
      return res.status(400).json({ error: 'invalid stack', details: stackErrors });
    }
    const draft = await updateDraftStack(req.params.id, draftOwner(req), stack);
    if (!draft) return res.status(404).json({ error: 'Draft not found or not open' });
    return res.json({ success: true, draft });
  } catch (error: any) {
    logger.error({ error }, 'Failed to update feed draft stack');
    return res.status(500).json({ error: 'Failed to update draft' });
  }
});

feedCmsRouter.post('/drafts/:id/status', requireArtemisSession, async (req: any, res) => {
  try {
    const { status } = req.body ?? {};
    if (!['open', 'published', 'abandoned'].includes(status)) {
      return res.status(400).json({ error: 'bad status' });
    }
    const draft = await setDraftStatus(req.params.id, draftOwner(req), status);
    if (!draft) return res.status(404).json({ error: 'Draft not found' });
    return res.json({ success: true, draft });
  } catch (error: any) {
    logger.error({ error }, 'Failed to set feed draft status');
    return res.status(500).json({ error: 'Failed to set draft status' });
  }
});
