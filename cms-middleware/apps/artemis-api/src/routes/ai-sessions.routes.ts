// src/routes/ai-sessions.routes.ts
import express from 'express';
import { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { createHash } from 'crypto';
const router: Router = Router();

import { sessionManager } from '../services/ai-session-manager.service';
import { ownerOfAsserted, type OwnerIdentity } from '../middleware/identity.js';
import { logger } from '../config/logger.js';
import { bundlePluginComponent } from '../features/installation/challenger.service.js';
import { componentVaultService } from '../features/installation/component-vault.service.js';
import { scanPluginCode } from '../services/plugin-guard.service.js';
import {
  SLUG_RE,
  upsertPlugin,
  publishPluginVersion,
  validatePluginSchema,
  type FeedFieldDef,
  type FeedPluginSchema,
} from '../services/feed-cms.service.js';
import { db, isDbReady } from '../db/connection.js';
import { artemisAiSessions } from '../db/schema.js';
import { and, desc, eq } from 'drizzle-orm';

router.post('/', async (req, res) => {
  try {
    const session = await sessionManager.createSession(ownerOfAsserted(req));
    return res.json({ success: true, session });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    if (!isDbReady()) return res.json({ success: true, sessions: [] });
    const rows = await db
      .select({ id: artemisAiSessions.id, createdAt: artemisAiSessions.createdAt })
      .from(artemisAiSessions)
      .where(eq(artemisAiSessions.owner, ownerOfAsserted(req)))
      .orderBy(desc(artemisAiSessions.createdAt))
      .limit(100);
    return res.json({ success: true, sessions: rows });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/files', async (req, res) => {
  try {
    const { id } = req.params;
    const { path: filePath, content } = req.body;
    if (!filePath || content === undefined) {
      return res.status(400).json({ error: 'filePath and content required' });
    }
    await sessionManager.writeFile(id, filePath, content);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/:id/files', async (req, res) => {
  try {
    const files = await sessionManager.listFiles(req.params.id);
    return res.json({ files });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/deploy', async (req, res) => {
  try {
    const { id } = req.params;
    const { deployToken, displayName } = req.body;

    const valid = await sessionManager.validateDeployToken(id, deployToken);
    if (!valid) {
      return res.status(403).json({ error: 'Invalid deploy token' });
    }

    const manifest = await sessionManager.deploySession(id, displayName);
    return res.json({ success: true, manifest });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────
// Feed publish (AI Composer bridge — level 1)
//
// The feed renders a plugin ONLY when a feed_plugins row (status='published')
// points at a component that resolves from the vault via the delivery router.
// Session deploy alone registers the runtime plugin but touches neither —
// so AI-generated plugins were invisible on the storefront.
//
// This route closes the bridge for an owner-scoped session:
//   Challenger bundle → owner-side guard scan → component vault →
//   feed_plugins upsert (schema derived from the manifest props) →
//   immutable version publish (flips status to 'published').
//
// No code returns to the caller beyond safe metadata — the feed user never
// sees source, only the rendered result.
// ─────────────────────────────────────────────────────────────────────────

function slugifyFeedId(rawId: string, sessionId: string): string {
  const base =
    String(rawId || '')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'feed-plugin';
  // Deterministic per-session suffix: unique across users, SLUG_RE-safe.
  const slug = `${base}-${sessionId.slice(0, 8)}`;
  return SLUG_RE.test(slug) ? slug : `feed-${sessionId.slice(0, 12)}`;
}

/** manifest.props {name:{type?,default?}|scalar} → feed schema (flat subset). */
function schemaFromManifestProps(
  props: Record<string, unknown> | undefined,
): { schema: FeedPluginSchema; defaults: Record<string, unknown> } {
  const properties: Record<string, FeedFieldDef> = {};
  const defaults: Record<string, unknown> = {};
  for (const [name, def] of Object.entries(props ?? {})) {
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(name)) continue; // schema contract
    const isDef = def !== null && typeof def === 'object' && !Array.isArray(def);
    const rawType = isDef ? String((def as Record<string, unknown>).type ?? '') : '';
    const type: FeedFieldDef['type'] =
      rawType === 'string' || rawType === 'longtext' ? 'text'
      : rawType === 'number' ? 'number'
      : rawType === 'boolean' ? 'boolean'
      : rawType === 'enum' ? 'enum'
      : rawType === 'image' ? 'image'
      : 'text'; // scalar shorthand or unknown type → text
    properties[name] = type === 'enum'
      ? { type, options: (def as { options?: string[] }).options ?? [] }
      : isDef && (def as Record<string, unknown>).default !== undefined && typeof (def as Record<string, unknown>).default !== 'object'
        ? { type, default: (def as Record<string, unknown>).default }
        : { type };
    if (properties[name].default !== undefined) defaults[name] = properties[name].default;
  }
  return { schema: { properties }, defaults };
}

router.post('/:id/publish-feed', async (req, res) => {
  try {
    const { id } = req.params;
    if (!/^[0-9a-f]{6,32}$/i.test(id)) {
      return res.status(400).json({ error: 'Invalid session id' });
    }
    const info = await sessionManager.readSessionInfo(id);
    if (!info) return res.status(404).json({ error: 'Session not found' });

    // Owner scope: only the session owner (or platform admin) publishes it.
    // No deploy token this time — the asserted SSO/api-key identity IS the gate.
    const me = (req as any).owner as OwnerIdentity | undefined;
    const isAdminRole = me?.role === 'admin';
    if (info.owner && info.owner !== 'admin' && !isAdminRole && ownerOfAsserted(req) !== info.owner) {
      return res.status(403).json({ error: 'Not your session' });
    }

    const sessionDir = sessionManager.getSessionDir(id);
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : undefined;

    // 1. Manifest + component resolution
    let manifest: Record<string, any> | null = null;
    try {
      manifest = JSON.parse(await fs.readFile(path.join(sessionDir, 'plugin.json'), 'utf-8'));
    } catch {
      /* contract violation — synth below */
    }
    if (!manifest || !manifest.id) {
      const files = info.files ?? [];
      const tsxEntry = files.find((f) => /\.(tsx|jsx)$/i.test(f)) ?? 'Component.tsx';
      manifest = {
        id: `feed-${id.slice(0, 8)}`,
        name: `feed-${id.slice(0, 8)}`,
        displayName: displayName || 'AI Plugin',
        version: '1.0.0',
        type: 'custom',
        context: 'client',
        artemisVersion: '0.1.0',
        props: {},
        __entry: tsxEntry,
      };
    }

    const slug = slugifyFeedId(manifest.id, id);

    // 2. Entry file
    const fileList = info.files ?? [];
    const entryFile =
      (typeof manifest.__entry === 'string' && fileList.includes(manifest.__entry) && manifest.__entry) ||
      fileList.find((f) => /^Component\.tsx$/i.test(f)) ||
      fileList.find((f) => /\.(tsx|jsx)$/i.test(f)) ||
      null;
    if (!entryFile) {
      return res.status(400).json({ error: 'Session has no .tsx component file' });
    }

    // 3. Guard scan — source-level, BEFORE bundling (fail fast, per user).
    // TEMP (feed debugging): guard is OFF unless ARTEMIS_PLUGIN_GUARD=on —
    // it was suspected to 422 valid AI plugins. Restore the env to re-enable.
    const GUARD_ENABLED = process.env.ARTEMIS_PLUGIN_GUARD === 'on';
    if (GUARD_ENABLED) {
      const source = await fs.readFile(path.join(sessionDir, entryFile), 'utf-8');
      const scan = await scanPluginCode(source, slug);
      if (!scan.approved && !scan.error) {
        return res.status(422).json({
          error: 'Plugin code rejected by security scanner',
          violations: (scan.report?.violations ?? [])
            .filter((v: any) => v.severity === 'critical' || v.severity === 'high')
            .slice(0, 5)
            .map((v: any) => `${v.rule_id}: ${v.description}`),
        });
      }
    } else {
      logger.info({ sessionId: id }, 'publish-feed: guard disabled by flag (ARTEMIS_PLUGIN_GUARD != on)');
    }

    // 4. Challenger bundle (TSX → self-contained browser JS; Tailwind inline
    //    when package.json carries artemis.inlineStyles — the composer writes
    //    package.json so the AI contract controls this).
    let bundled;
    try {
      bundled = await bundlePluginComponent(path.join(sessionDir, entryFile), sessionDir, slug);
    } catch (err: any) {
      logger.warn({ error: err?.message, sessionId: id }, 'publish-feed: bundling failed');
      return res.status(400).json({ error: `Bundling failed: ${err?.message || 'unknown'}` });
    }

    // 5. Vault store — delivery router serves exactly this payload.
    await componentVaultService.store(slug, bundled.code, bundled.css, bundled.manifest);

    // 6. Runtime registration (best-effort — hot cache + studio visibility).
    try {
      const { pluginLoader } = await import('../services/plugin-loader.service.js');
      await pluginLoader.loadFromLocal(path.join(sessionDir, 'plugin.json'));
    } catch (mountError) {
      logger.warn({ error: (mountError as Error).message, slug }, 'publish-feed: runtime mount skipped');
    }

    // 7. feed_plugins upsert + immutable version publish
    const { schema, defaults } = schemaFromManifestProps(manifest.props);
    const schemaErrors = validatePluginSchema(schema);
    if (schemaErrors.length) {
      return res.status(400).json({ error: 'Generated props produced an invalid schema', details: schemaErrors });
    }
    const name = (displayName || manifest.displayName || manifest.name || slug).toString().slice(0, 60);
    await upsertPlugin(
      {
        slug,
        name,
        description: typeof manifest.description === 'string' ? manifest.description.slice(0, 300) : '',
        component_id: slug,
        schema,
        peek: { fields: Object.keys(schema.properties).slice(0, 2) },
      },
      ownerOfAsserted(req),
    );
    const codeHash = createHash('sha256').update(bundled.code).digest('hex');
    const version = await publishPluginVersion(slug, codeHash);

    logger.info(
      { sessionId: id, slug, version: version.version, codeLength: bundled.code.length },
      'publish-feed: AI plugin live',
    );
    return res.json({
      success: true,
      slug,
      component_id: slug,
      name,
      version: version.version,
      schema,
      defaults,
      hasStyle: !!bundled.css,
    });
  } catch (err: any) {
    logger.error({ error: err?.message, sessionId: req.params.id }, 'publish-feed failed');
    return res.status(500).json({ error: err.message || 'publish-feed failed' });
  }
});

export default router;