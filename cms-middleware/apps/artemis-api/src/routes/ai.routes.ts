/**
 * Artemis AI routes — server-side provider gateway + key vault admin.
 *
 * All chat goes through the gateway (keys never reach the browser).
 * Mounted at /api/ai (see app.ts).
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import { createHmac } from 'crypto';
import { logger } from '../config/logger.js';
import { aiGateway, type ProviderKind } from '../services/ai-provider-gateway.service.js';
import { mcpService } from '../services/mcp.service.js';
import { listOfferedModels } from '../services/offered-models.service.js';
import * as chats from '../services/chats.service.js';
import { authenticateApiKey } from '../middleware/auth.js';
import { parseOwnerAssertion, requireRoleAdmin, type OwnerRole } from '../middleware/identity.js';
import * as userModels from '../services/user-models.service.js';

const router: Router = Router();

/**
 * Access model (in order):
 *  1. DEV_MODE open (local dev, no edge proxy).
 *  2. x-api-key (service/API clients, any env).
 *  3. Artemis session cookie (browsers via hub SSO — zero passwords).
 * (The global /api gate in app.ts already enforced one of these; here we
 * just materialize the identity for owner/role scoping.)
 */
export interface AiIdentity {
  user: string;
  email: string;
  groups: string[];
  role: OwnerRole;
  via: 'dev' | 'api-key' | 'sso';
}

declare global {
  namespace Express {
    interface Request {
      aiIdentity?: AiIdentity;
    }
  }
}

// ---------------- Owner assertion (service BFF → real user identity) ----------------
// The web BFF authenticates with the shared service key but must act ON
// BEHALF of a concrete storefront user. It sends `x-assert-owner` =
// `${email}.${hmacSHA256(email, HUB_SSO_SECRET)}` — the same shared secret
// that protects the hub SSO ticket hop. The endpoint is internal-network
// only (docker network), the HMAC defeats any header spoofing behind the
// edge, and asserted identities are ALWAYS scoped as plain 'user' role so
// they can never touch admin surfaces.
async function aiAccess(req: Request, res: Response, next: NextFunction) {
  if (process.env.DEV_MODE === 'true' || process.env.SKIP_AUTH_IN_DEV === 'true') {
    req.aiIdentity = { user: 'dev', email: 'dev@local', groups: ['admins'], role: 'admin', via: 'dev' };
    req.owner = { id: 'admin', email: 'dev@local', user: 'dev', groups: ['admins'], role: 'admin', via: 'dev' };
    return next();
  }
  // x-api-key path — only when a key is actually presented
  if (req.headers['x-api-key']) {
    return authenticateApiKey(req, res, (err?: unknown) => {
      if (err) return next(err);
      // Service key acting on behalf of a verified storefront user?
      const asserted = parseOwnerAssertion(req);
      if (asserted) {
        req.aiIdentity = { user: asserted, email: asserted, groups: [], role: 'user', via: 'api-key' };
        req.owner = { id: asserted, email: asserted, user: asserted, groups: [], role: 'user', via: 'api-key' };
        return next();
      }
      const groups = req.apiKey?.permissions || [];
      const admin = groups.includes('admins') || groups.includes('lldap_admin');
      req.aiIdentity = { user: req.apiKey?.name || 'api-key', email: 'api-key@local', groups, role: admin ? 'admin' : 'user', via: 'api-key' };
      req.owner = { id: req.aiIdentity.email, email: req.aiIdentity.email, user: req.aiIdentity.user, groups, role: req.aiIdentity.role, via: 'api-key' };
      return next();
    });
  }
  // Artemis session (browsers via hub SSO)
  if (req.owner) {
    req.aiIdentity = {
      user: req.owner.user,
      email: req.owner.email,
      groups: req.owner.groups,
      role: req.owner.role,
      via: req.owner.via === 'sso' ? 'sso' : req.owner.via === 'dev' ? 'dev' : 'api-key',
    };
    return next();
  }
  // No Artemis login page exists — browsers arrive via hub SSO cookie.
  // If we reach here, the session is missing/invalid.
  res.status(401).json({
    error: 'AI gateway requires an Artemis session (via hub SSO) or x-api-key.',
    code: 'AI_AUTH_REQUIRED',
  });
}

/** Key-vault writes are admin-only outside dev. */
function requireAiAdmin(req: Request, res: Response, next: NextFunction) {
  return requireRoleAdmin(req, res, next);
}

function ownerOf(req: Request): { owner: string; isAdmin: boolean } {
  const id = req.aiIdentity;
  if (!id) return { owner: 'admin', isAdmin: false };
  return { owner: id.email || id.user, isAdmin: id.role === 'admin' };
}

router.use(aiAccess);

const PROVIDERS: ProviderKind[] = ['openai', 'anthropic', 'google'];

function projectOf(req: Request): string {
  const q = (req.query.projectId || (req.body as any)?.projectId || req.headers['x-project-id'] || '').toString();
  return q || 'default-project';
}

// ---------------- POST /api/ai/chat ----------------
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { provider, model, messages, params, baseUrl, stream } = req.body ?? {};
    if (!PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: `provider must be one of: ${PROVIDERS.join(', ')}` });
    }
    if (!model || typeof model !== 'string') {
      return res.status(400).json({ error: 'model is required' });
    }
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages[] is required' });
    }
    const chatReq = {
      projectId: projectOf(req),
      provider: provider as ProviderKind,
      model,
      baseUrl: typeof baseUrl === 'string' ? baseUrl : undefined,
      messages,
      params: params ?? {},
      stream: stream === true,
      ...ownerOf(req),
    };

    if (stream === true) {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      });
      const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
      try {
        const result = await aiGateway.chatStream(chatReq, (delta) => send({ delta }));
        send({ done: true, usage: result.usage });
        return res.end();
      } catch (error: any) {
        send({ error: error.message });
        return res.end();
      }
    }

    const result = await aiGateway.chat(chatReq);
    return res.json({ success: true, content: result.content, usage: result.usage });
  } catch (error: any) {
    logger.warn({ error: error?.message }, 'AI chat failed');
    const status = typeof error?.status === 'number' ? error.status : 500;
    return res.status(status).json({ error: error.message || 'AI request failed' });
  }
});

// ---------------- GET /api/ai/me (identity + role + quota, drives frontend gating) ----------------
router.get('/me', async (req: Request, res: Response) => {
  const id = req.aiIdentity!;
  const owner = id.email || id.user;
  let quota: { plan: string; used: number; quota: number | null } | null = null;
  if (id.role !== 'admin') {
    try {
      const { ensureFreeGrant } = await import('../services/grants.service.js');
      const g = await ensureFreeGrant(owner);
      quota = { plan: g.plan, used: Number(g.usedTokens) || 0, quota: g.quotaTokens == null ? null : Number(g.quotaTokens) };
    } catch {
      quota = null;
    }
  } else {
    quota = { plan: 'admin', used: 0, quota: null };
  }
  return res.json({
    success: true,
    me: { id: owner, email: id.email, user: id.user, role: id.role, via: id.via, quota },
  });
});

// ---------------- GET /api/ai/providers ----------------
router.get('/providers', async (req: Request, res: Response) => {
  try {
    const { owner, isAdmin } = ownerOf(req);
    const status = await aiGateway.providerStatus(projectOf(req), owner, isAdmin);
    return res.json({ success: true, projectId: projectOf(req), providers: status });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- POST /api/ai/keys  (BYOK store) ----------------
// Two entry modes:
//  • asserted service key (storefront BFF — web user identity): SELF-SERVICE.
//    owner is FORCED to the asserted email — body.owner is ignored so a user
//    can never plant a key for someone else; no admin role required.
//  • admin (SSO browser / plain admin service key): may pass `owner` to
//    store a key FOR another user (grant flow); otherwise key belongs to
//    the caller.
router.post('/keys', async (req: Request, res: Response) => {
  try {
    const { provider, apiKey, label, owner, baseUrl } = req.body ?? {};
    if (!PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: `provider must be one of: ${PROVIDERS.join(', ')}` });
    }
    if (!apiKey || typeof apiKey !== 'string') {
      return res.status(400).json({ error: 'apiKey is required' });
    }
    if (apiKey.length > 4096) {
      return res.status(400).json({ error: 'apiKey too long' });
    }
    const me = ownerOf(req);
    const assertedOwner = req.aiIdentity?.via === 'api-key' && me.owner !== 'api-key@local';
    const beneficiary = assertedOwner
      ? me.owner
      : (typeof owner === 'string' && owner.trim() ? owner.trim().toLowerCase() : me.owner);
    if (!assertedOwner && me.isAdmin === false) {
      return res.status(403).json({ error: 'Admin role required.', code: 'AI_FORBIDDEN' });
    }
    const saved = await aiGateway.storeByokKey(projectOf(req), provider, apiKey, label, beneficiary, me.owner, typeof baseUrl === 'string' ? baseUrl : undefined);
    logger.info({ provider, owner: beneficiary, hasBaseUrl: !!baseUrl }, 'BYOK store ok');
    return res.json({ success: true, key: { ...saved, owner: beneficiary } });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- DELETE /api/ai/keys/:provider ----------------
// Asserted (self-service): can only delete own keys. Admin: any owner.
router.delete('/keys/:provider', async (req: Request, res: Response) => {
  try {
    const provider = req.params.provider as ProviderKind;
    if (!PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: `provider must be one of: ${PROVIDERS.join(', ')}` });
    }
    const me = ownerOf(req);
    const assertedOwner = req.aiIdentity?.via === 'api-key' && me.owner !== 'api-key@local';
    const qOwner = assertedOwner
      ? me.owner
      : ((req.query.owner || '').toString().trim().toLowerCase() || me.owner);
    if (!assertedOwner && me.isAdmin === false) {
      return res.status(403).json({ error: 'Admin role required.', code: 'AI_FORBIDDEN' });
    }
    const qBase = (req.query.baseUrl || '').toString() || undefined;
    await aiGateway.deleteByokKey(projectOf(req), provider, qOwner, qBase);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- POST /api/ai/mcp/tokens (issue scoped token, admin-only) ----------------
router.post('/mcp/tokens', requireAiAdmin, async (req: Request, res: Response) => {
  try {
    const { sessionId, scopes, label, owner } = req.body ?? {};
    const me = ownerOf(req);
    const issued = await mcpService.issueToken({
      projectId: projectOf(req),
      owner: (typeof owner === 'string' && owner.trim() ? owner.trim().toLowerCase() : me.owner),
      sessionId: sessionId ?? null,
      scopes,
      label,
    });
    // Raw token is shown ONCE — store it somewhere safe, it cannot be recovered.
    return res.json({ success: true, ...issued });
  } catch (error: any) {
    return res.status(400).json({ error: error.message });
  }
});

// ---------------- DELETE /api/ai/mcp/tokens/:id (revoke, admin-only) ----------------
router.delete('/mcp/tokens/:id', requireAiAdmin, async (req: Request, res: Response) => {
  try {
    // Admin scope: no owner filter (admins revoke anyone's token).
    await mcpService.revokeToken(req.params.id, projectOf(req));
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- GET /api/ai/mcp/tools (visible catalog, no auth needed for shape) ----------------
router.get('/mcp/tools', async (_req: Request, res: Response) => {
  return res.json({ success: true, tools: mcpService.listTools() });
});

// ---------------- GET /api/ai/models (offered catalog — what WE provide) ----------------
router.get('/models', async (_req: Request, res: Response) => {
  try {
    const models = await listOfferedModels(false);
    return res.json({
      success: true,
      models: models.map((m) => ({
        id: m.id,
        name: m.label,
        provider: m.provider,
        model: m.model,
        endpoint: m.endpoint,
      })),
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ─────────────── Per-user custom models (self-service, any identity) ─────────
// Owner is ALWAYS the caller's resolved identity (asserted email for the
// storefront service key, SSO email for browsers) — no cross-owner writes.

router.get('/me/models', async (req: Request, res: Response) => {
  const me = ownerOf(req);
  const models = await userModels.listUserModels(me.owner);
  return res.json({ success: true, models });
});

router.post('/me/models', async (req: Request, res: Response) => {
  try {
    const me = ownerOf(req);
    const { label, model, provider, baseUrl } = req.body ?? {};
    const out = await userModels.upsertUserModel(me.owner, {
      label: String(label ?? ''),
      model: String(model ?? ''),
      provider: (PROVIDERS.includes(provider) ? provider : 'openai') as ProviderKind,
      baseUrl: typeof baseUrl === 'string' ? baseUrl : null,
    });
    if (!out.ok) return res.status(400).json({ error: out.error });
    return res.json({ success: true, model: out.model });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/me/models/:id', async (req: Request, res: Response) => {
  const me = ownerOf(req);
  const ok = await userModels.deleteUserModel(me.owner, req.params.id);
  return res.json({ success: ok });
});

// ---------------- Chat sessions (server-side, owner-scoped) ----------------
// The browser keeps a localStorage cache only; these endpoints are truth.
router.get('/chats', async (req: Request, res: Response) => {
  try {
    return res.json({ success: true, sessions: await chats.listChats(ownerOf(req).owner) });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/chats', async (req: Request, res: Response) => {
  try {
    const session = await chats.createChat(ownerOf(req).owner, req.body?.title);
    return res.json({ success: true, session });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.get('/chats/:id', async (req: Request, res: Response) => {
  try {
    const session = await chats.getChat(ownerOf(req).owner, req.params.id);
    if (!session) return res.status(404).json({ error: 'Chat session not found' });
    return res.json({ success: true, session });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.put('/chats/:id', async (req: Request, res: Response) => {
  try {
    const session = await chats.saveChat(ownerOf(req).owner, req.params.id, req.body ?? {});
    if (!session) return res.status(404).json({ error: 'Chat session not found' });
    return res.json({ success: true, session });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

router.delete('/chats/:id', async (req: Request, res: Response) => {
  try {
    await chats.deleteChat(ownerOf(req).owner, req.params.id);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

export default router;
