/**
 * Artemis MCP endpoint — JSON-RPC 2.0 over HTTP.
 *
 *   POST /api/mcp
 *   Authorization: Bearer <artemis-mcp_...>
 *   { "jsonrpc": "2.0", "id": 1, "method": "initialize|tools/list|tools/call", "params": {...} }
 *
 * Auth is the tenant boundary: the bearer token carries projectId (+ optional
 * sessionId) and an explicit scope list. See services/mcp.service.ts.
 */

import { Router, type Request, type Response } from 'express';
import { logger } from '../config/logger.js';
import { mcpService } from '../services/mcp.service.js';

const router: Router = Router();

function bearer(req: Request): string | null {
  const h = (req.headers.authorization || '').trim();
  if (!h.toLowerCase().startsWith('bearer ')) return null;
  return h.slice(7).trim() || null;
}

function rpcError(res: Response, id: unknown, code: number, message: string, data?: unknown) {
  return res.json({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });
}

router.post('/', async (req: Request, res: Response) => {
  const { jsonrpc, id, method, params } = req.body ?? {};
  if (jsonrpc !== '2.0' || typeof method !== 'string') {
    return rpcError(res, id, -32600, 'Invalid Request: expected JSON-RPC 2.0 {method, params}');
  }

  try {
    if (method === 'initialize') {
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          serverInfo: { name: 'artemis-mcp', version: '1.0.0' },
          capabilities: { tools: {} },
        },
      });
    }

    // Everything else requires a scoped token (the tenant boundary)
    const ctx = await mcpService.verifyToken(bearer(req) || '');
    if (!ctx) {
      return rpcError(res, id, -32001, 'Unauthorized: valid Bearer MCP token required');
    }

    if (method === 'tools/list') {
      const all = mcpService.listTools();
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          tools: all
            .filter((t) => ctx.scopes.includes(t.requiredScope))
            .map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
        },
      });
    }

    if (method === 'tools/call') {
      const { name, arguments: args } = (params as any) ?? {};
      if (!name) return rpcError(res, id, -32602, 'Missing tool name (params.name)');
      try {
        const result = await mcpService.callTool(String(name), args ?? {}, ctx);
        return res.json({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] } });
      } catch (error: any) {
        const code = typeof error?.code === 'number' ? error.code : -32603;
        return rpcError(res, id, code, error?.message || 'Tool execution failed');
      }
    }

    return rpcError(res, id, -32601, `Method not found: ${method}`);
  } catch (error: any) {
    logger.warn({ error: error?.message, method }, 'MCP request failed');
    return rpcError(res, id, -32603, 'Internal error');
  }
});

export default router;
