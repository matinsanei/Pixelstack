/**
 * Artemis admin routes — quota grants + key management FOR other users.
 * Mounted at /api/admin (see app.ts). Admin role only (LLDAP admins group).
 *
 * What admins do here:
 *  - list / set quota grants (free|paid, token budget, usage reset)
 *  - store a provider key FOR a user (beneficiary = owner)
 *  - issue an MCP token FOR a user
 */

import { Router, type Request, type Response } from 'express';
import { logger } from '../config/logger.js';
import { aiGateway, type ProviderKind } from '../services/ai-provider-gateway.service.js';
import { mcpService } from '../services/mcp.service.js';
import { requireRoleAdmin } from '../middleware/identity.js';
import {
  getGrant,
  setGrant,
  resetUsage,
  listGrants,
  ensureFreeGrant,
} from '../services/grants.service.js';
import {
  listOfferedModels,
  addOfferedModel,
  setOfferedModelEnabled,
  deleteOfferedModel,
} from '../services/offered-models.service.js';

const router: Router = Router();

router.use(requireRoleAdmin);

function adminOf(req: Request): string {
  return req.owner?.id ?? req.aiIdentity?.email ?? 'admin';
}

function projectOf(req: Request): string {
  const q = (req.query.projectId || (req.body as any)?.projectId || req.headers['x-project-id'] || '').toString();
  return q || 'default-project';
}

// ---------------- GET /api/admin/grants (list all) ----------------
router.get('/grants', async (_req: Request, res: Response) => {
  return res.json({ success: true, grants: await listGrants() });
});

// ---------------- GET /api/admin/grants/meta (defaults) ----------------
router.get('/grants/meta', async (_req: Request, res: Response) => {
  return res.json({
    success: true,
    meta: { freeQuotaDefault: Number(process.env.ARTEMIS_FREE_QUOTA_TOKENS || 250_000) },
  });
});

// ---------------- POST /api/admin/grants/bulk (all existing rows) ----------------
// Body: { plan?: 'free'|'paid', quotaTokens?: number|null }
router.post('/grants/bulk', async (req: Request, res: Response) => {
  try {
    const { plan, quotaTokens } = req.body ?? {};
    if (plan !== undefined && plan !== 'free' && plan !== 'paid') {
      return res.status(400).json({ error: "plan must be 'free' or 'paid'" });
    }
    if (quotaTokens !== undefined && quotaTokens !== null && (!Number.isFinite(quotaTokens) || quotaTokens < 0)) {
      return res.status(400).json({ error: 'quotaTokens must be a non-negative number or null (unlimited)' });
    }
    const rows = await listGrants();
    let updated = 0;
    for (const g of rows) {
      await setGrant(g.owner, { plan, quotaTokens: quotaTokens ?? undefined }, adminOf(req));
      updated++;
    }
    logger.info({ by: adminOf(req), updated, plan }, 'Bulk grants updated');
    return res.json({ success: true, updated });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- GET /api/admin/grants/:owner ----------------
router.get('/grants/:owner', async (req: Request, res: Response) => {
  const owner = req.params.owner.trim().toLowerCase();
  const grant = (await getGrant(owner)) ?? (await ensureFreeGrant(owner));
  return res.json({ success: true, grant });
});

// ---------------- POST /api/admin/grants/:owner ----------------
// Body: { plan?: 'free'|'paid', quotaTokens?: number|null }
router.post('/grants/:owner', async (req: Request, res: Response) => {
  try {
    const owner = req.params.owner.trim().toLowerCase();
    if (!owner.includes('@')) {
      return res.status(400).json({ error: 'owner must be a user email' });
    }
    const { plan, quotaTokens } = req.body ?? {};
    if (plan !== undefined && plan !== 'free' && plan !== 'paid') {
      return res.status(400).json({ error: "plan must be 'free' or 'paid'" });
    }
    if (quotaTokens !== undefined && quotaTokens !== null && (!Number.isFinite(quotaTokens) || quotaTokens < 0)) {
      return res.status(400).json({ error: 'quotaTokens must be a non-negative number or null (unlimited)' });
    }
    const grant = await setGrant(owner, { plan, quotaTokens: quotaTokens ?? undefined }, adminOf(req));
    return res.json({ success: true, grant });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- POST /api/admin/grants/:owner/reset (zero usage) ----------------
router.post('/grants/:owner/reset', async (req: Request, res: Response) => {
  const owner = req.params.owner.trim().toLowerCase();
  const grant = await resetUsage(owner, adminOf(req));
  return res.json({ success: true, grant });
});

// ---------------- POST /api/admin/keys (BYOK for a user) ----------------
// Body: { owner, provider, apiKey, label?, baseUrl? }
router.post('/keys', async (req: Request, res: Response) => {
  try {
    const { owner, provider, apiKey, label, baseUrl } = req.body ?? {};
    const providers: ProviderKind[] = ['openai', 'anthropic', 'google'];
    if (!owner || typeof owner !== 'string' || !owner.includes('@')) {
      return res.status(400).json({ error: 'owner (user email) is required' });
    }
    if (!providers.includes(provider)) {
      return res.status(400).json({ error: `provider must be one of: ${providers.join(', ')}` });
    }
    if (!apiKey || typeof apiKey !== 'string') {
      return res.status(400).json({ error: 'apiKey is required' });
    }
    const saved = await aiGateway.storeByokKey(
      projectOf(req),
      provider,
      apiKey,
      label,
      owner.trim().toLowerCase(),
      adminOf(req),
      typeof baseUrl === 'string' ? baseUrl : undefined
    );
    return res.json({ success: true, key: { ...saved, owner: owner.trim().toLowerCase() } });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- POST /api/admin/mcp/tokens (MCP token for a user) ----------------
router.post('/mcp/tokens', async (req: Request, res: Response) => {
  try {
    const { owner, sessionId, scopes, label } = req.body ?? {};
    if (!owner || typeof owner !== 'string' || !owner.includes('@')) {
      return res.status(400).json({ error: 'owner (user email) is required' });
    }
    const issued = await mcpService.issueToken({
      projectId: projectOf(req),
      owner: owner.trim().toLowerCase(),
      sessionId: sessionId ?? null,
      scopes,
      label,
    });
    logger.info({ by: adminOf(req), for: owner }, 'Admin issued MCP token');
    return res.json({ success: true, ...issued });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});

// ---------------- Offered models (what users see in the picker) ----------------
router.get('/models', async (_req: Request, res: Response) => {
  return res.json({ success: true, models: await listOfferedModels(true) });
});

router.post('/models', async (req: Request, res: Response) => {
  try {
    const { label, provider, model, endpoint } = req.body ?? {};
    const row = await addOfferedModel({ label, provider, model, endpoint });
    return res.json({ success: true, model: row });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});

router.patch('/models/:id', async (req: Request, res: Response) => {
  try {
    await setOfferedModelEnabled(req.params.id, req.body?.enabled !== false);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/models/:id', async (req: Request, res: Response) => {
  try {
    await deleteOfferedModel(req.params.id);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
