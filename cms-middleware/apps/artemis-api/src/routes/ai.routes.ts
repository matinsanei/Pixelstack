/**
 * Artemis AI routes — server-side provider gateway + key vault admin.
 *
 * All chat goes through the gateway (keys never reach the browser).
 * Mounted at /api/ai (see app.ts).
 */

import { Router, type Request, type Response, type NextFunction } from 'express';
import { logger } from '../config/logger.js';
import { aiGateway, type ProviderKind } from '../services/ai-provider-gateway.service.js';
import { mcpService } from '../services/mcp.service.js';
import { authenticateApiKey } from '../middleware/auth.js';

const router: Router = Router();

/**
 * Access model (in order):
 *  1. DEV_MODE open (local dev, no edge proxy).
 *  2. x-api-key (service/API clients, any env).
 *  3. Authelia identity headers (production behind Traefik forward-auth:
 *     Remote-User / Remote-Groups). Trusted ONLY when the direct TCP peer
 *     is loopback or private-range (i.e. Traefik or host itself) — never
 *     from a public peer, so headers can't be spoofed from the internet.
 *     (optionalAuthenticate in middleware/auth.ts is not actually optional —
 *     it forwards authenticate() errors via next(error) — so we gate explicitly.)
 */
function isPrivatePeer(req: Request): boolean {
  const raw = req.socket?.remoteAddress || '';
  const ip = raw.replace(/^::ffff:/, '');
  if (ip === '127.0.0.1' || ip === '::1') return true;
  const parts = ip.split('.').map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    if (parts[0] === 10) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  return false;
}

export interface AiIdentity {
  user: string;
  groups: string[];
  via: 'dev' | 'api-key' | 'authelia';
}

declare global {
  namespace Express {
    interface Request {
      aiIdentity?: AiIdentity;
    }
  }
}

async function aiAccess(req: Request, res: Response, next: NextFunction) {
  if (process.env.DEV_MODE === 'true' || process.env.SKIP_AUTH_IN_DEV === 'true') {
    req.aiIdentity = { user: 'dev', groups: ['admins'], via: 'dev' };
    return next();
  }
  // x-api-key path — only when a key is actually presented
  if (req.headers['x-api-key']) {
    return authenticateApiKey(req, res, (err?: unknown) => {
      if (err) return next(err);
      req.aiIdentity = { user: req.apiKey?.name || 'api-key', groups: req.apiKey?.permissions || [], via: 'api-key' };
      return next();
    });
  }
  // Authelia edge identity (production)
  if (process.env.AI_TRUST_PROXY_HEADERS !== 'false' && isPrivatePeer(req)) {
    const user = (req.headers['remote-user'] || '').toString();
    if (user) {
      const groups = (req.headers['remote-groups'] || '')
        .toString()
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean);
      req.aiIdentity = { user, groups, via: 'authelia' };
      return next();
    }
  }
  // No Artemis login page exists — browsers arrive via Authelia session.
  // If we reach here, the edge did not authenticate (or headers untrusted).
  res.status(401).json({
    error: 'AI gateway requires an authenticated session (via Authelia) or x-api-key.',
    code: 'AI_AUTH_REQUIRED',
  });
}

/** Key-vault writes are admin-only outside dev. */
function requireAiAdmin(req: Request, res: Response, next: NextFunction) {
  const id = req.aiIdentity;
  if (id && (id.via === 'dev' || id.groups.includes('admins') || id.groups.includes('lldap_admin'))) return next();
  res.status(403).json({ error: 'Admin group required for key management.', code: 'AI_FORBIDDEN' });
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

// ---------------- GET /api/ai/providers ----------------
router.get('/providers', async (req: Request, res: Response) => {
  try {
    const status = await aiGateway.providerStatus(projectOf(req));
    return res.json({ success: true, projectId: projectOf(req), providers: status });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- POST /api/ai/keys (BYOK store, admin-only) ----------------
router.post('/keys', requireAiAdmin, async (req: Request, res: Response) => {
  try {
    const { provider, apiKey, label } = req.body ?? {};
    if (!PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: `provider must be one of: ${PROVIDERS.join(', ')}` });
    }
    if (!apiKey || typeof apiKey !== 'string') {
      return res.status(400).json({ error: 'apiKey is required' });
    }
    const saved = await aiGateway.storeByokKey(projectOf(req), provider, apiKey, label);
    return res.json({ success: true, key: saved });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- DELETE /api/ai/keys/:provider (admin-only) ----------------
router.delete('/keys/:provider', requireAiAdmin, async (req: Request, res: Response) => {
  try {
    const provider = req.params.provider as ProviderKind;
    if (!PROVIDERS.includes(provider)) {
      return res.status(400).json({ error: `provider must be one of: ${PROVIDERS.join(', ')}` });
    }
    await aiGateway.deleteByokKey(projectOf(req), provider);
    return res.json({ success: true });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

// ---------------- POST /api/ai/mcp/tokens (issue scoped token, admin-only) ----------------
router.post('/mcp/tokens', requireAiAdmin, async (req: Request, res: Response) => {
  try {
    const { sessionId, scopes, label } = req.body ?? {};
    const issued = await mcpService.issueToken({
      projectId: projectOf(req),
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

export default router;
