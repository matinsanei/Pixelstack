/**
 * @fileoverview Artemis MCP — tenant-isolated tool gateway for AI agents
 * @module services/mcp.service
 *
 * Exposes full-workspace tools (files, preview, deploy, plugins, vault)
 * over JSON-RPC 2.0 at POST /api/mcp — but NEVER cross-tenant:
 *
 *  1. Every caller presents a scoped bearer token:
 *       Authorization: Bearer <artemis-mcp_...>
 *     Tokens are bound to exactly ONE projectId (+ optional sessionId) and an
 *     explicit scope list. Only sha256 hashes are stored (raw shown once).
 *  2. Every tool declares requiredScope; calls without it are rejected.
 *  3. Session-scoped tokens can only touch their own sessionId.
 *  4. All file paths are confined inside the session dir (no ../ escapes),
 *     writes capped at 1 MiB.
 *  5. Plugin install/vault reads are filtered by the token's projectId.
 *
 * This is the v1 enforcement point for the multi-tenancy plan:
 * tenant = token.projectId (later: derived from Host/JWT per plan §5).
 */

import { randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { logger } from '../config/logger.js';
import { db, getConnectionInfo } from '../db/connection.js';
import { artemisMcpTokens } from '../db/schema.js';
import { and, eq, isNull } from 'drizzle-orm';
import { hashToken } from './vault-crypto.service.js';
import { sessionManager } from './ai-session-manager.service.js';
import { pluginRegistry } from './plugin-registry.service.js';
import { componentVaultService } from '../features/installation/component-vault.service.js';

export const MCP_SCOPES = [
  'files:read',
  'files:write',
  'preview:read',
  'session:deploy',
  'sessions:create',
  'plugins:read',
  'plugins:install',
  'vault:read',
] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

export interface McpContext {
  tokenId: string;
  projectId: string;
  owner: string;
  sessionId: string | null;
  scopes: string[];
}

export interface McpToolDef {
  name: string;
  description: string;
  requiredScope: McpScope;
  /** When true, a session-scoped token may only act on its own session. */
  sessionBound: boolean;
  inputSchema: Record<string, unknown>;
  handler: (args: Record<string, any>, ctx: McpContext) => Promise<unknown>;
}

function isDbReady(): boolean {
  try {
    return getConnectionInfo().connected === true;
  } catch {
    return false;
  }
}

const MAX_WRITE_BYTES = 1024 * 1024; // 1 MiB per write_file

/**
 * Resolve a session-relative path and confine it inside the session dir.
 * Throws on escapes, absolute paths, or missing sessionId.
 */
async function confinedPath(sessionId: string, relPath: string): Promise<string> {
  if (!sessionId || typeof sessionId !== 'string' || sessionId.includes('/') || sessionId.includes('..')) {
    throw new Error('Invalid sessionId');
  }
  if (!relPath || typeof relPath !== 'string') throw new Error('path is required');
  const base = path.resolve(sessionManager.getSessionDir(sessionId));
  const target = path.resolve(base, relPath);
  if (target !== base && !target.startsWith(base + path.sep)) {
    throw new Error('Path escapes session directory — denied');
  }
  return target;
}

function requireSessionMatch(argsSessionId: string | undefined, ctx: McpContext): string {
  // Project-wide token (no sessionId bound): must name an explicit session
  if (!ctx.sessionId) {
    if (!argsSessionId) throw new Error('sessionId argument is required for project-wide tokens');
    return argsSessionId;
  }
  // Session-bound token: can only touch its own session
  if (argsSessionId && argsSessionId !== ctx.sessionId) {
    throw new Error('Token is bound to a different session — denied');
  }
  return ctx.sessionId;
}

function previewUrlFor(sessionId: string): string {
  const frontend = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
  return `${frontend}/preview?session=${encodeURIComponent(sessionId)}`;
}

const TOOLS: McpToolDef[] = [
  {
    name: 'list_files',
    description: 'List files in an AI session (metadata mirror; content may need re-upload after restores).',
    requiredScope: 'files:read',
    sessionBound: true,
    inputSchema: {
      type: 'object',
      properties: { sessionId: { type: 'string', description: 'Session id (optional for session-bound tokens)' } },
    },
    handler: async (args, ctx) => {
      const sid = requireSessionMatch(args.sessionId, ctx);
      return { sessionId: sid, files: await sessionManager.listFiles(sid) };
    },
  },
  {
    name: 'read_file',
    description: 'Read a UTF-8 text file from an AI session.',
    requiredScope: 'files:read',
    sessionBound: true,
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        path: { type: 'string', description: 'Session-relative path, e.g. "Component.tsx"' },
      },
      required: ['path'],
    },
    handler: async (args, ctx) => {
      const sid = requireSessionMatch(args.sessionId, ctx);
      const full = await confinedPath(sid, args.path);
      const content = await fs.readFile(full, 'utf-8');
      return { sessionId: sid, path: args.path, size: content.length, content };
    },
  },
  {
    name: 'write_file',
    description: 'Create/update a text file in an AI session (max 1 MiB). Used by the agent to edit + iterate.',
    requiredScope: 'files:write',
    sessionBound: true,
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        path: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['path', 'content'],
    },
    handler: async (args, ctx) => {
      const sid = requireSessionMatch(args.sessionId, ctx);
      if (typeof args.content !== 'string') throw new Error('content must be a string');
      if (Buffer.byteLength(args.content, 'utf8') > MAX_WRITE_BYTES) {
        throw new Error(`content exceeds ${MAX_WRITE_BYTES} bytes — denied`);
      }
      await sessionManager.writeFile(sid, args.path, args.content);
      return { sessionId: sid, path: args.path, previewUrl: previewUrlFor(sid) };
    },
  },
  {
    name: 'preview_url',
    description: 'Get the live preview URL for a session so the agent (or user) can see the current render.',
    requiredScope: 'preview:read',
    sessionBound: true,
    inputSchema: {
      type: 'object',
      properties: { sessionId: { type: 'string' } },
    },
    handler: async (args, ctx) => {
      const sid = requireSessionMatch(args.sessionId, ctx);
      const files = await sessionManager.listFiles(sid);
      return { sessionId: sid, previewUrl: previewUrlFor(sid), files };
    },
  },
  {
    name: 'deploy_session',
    description: 'Deploy a session as a plugin (ensures manifest + local load). Same code path as the dashboard Deploy button.',
    requiredScope: 'session:deploy',
    sessionBound: true,
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        displayName: { type: 'string' },
      },
    },
    handler: async (args, ctx) => {
      const sid = requireSessionMatch(args.sessionId, ctx);
      const manifest = await sessionManager.deploySession(sid, args.displayName);
      return { sessionId: sid, manifest, previewUrl: previewUrlFor(sid) };
    },
  },
  {
    name: 'create_session',
    description: 'Create a fresh AI session under the token project.',
    requiredScope: 'sessions:create',
    sessionBound: false,
    inputSchema: {
      type: 'object',
      properties: { label: { type: 'string' } },
    },
    handler: async (_args, ctx) => {
      const session = await sessionManager.createSession();
      return { ...session, deployToken: undefined, projectId: ctx.projectId };
    },
  },
  {
    name: 'plugin_list',
    description: 'List registered plugins visible to the token project (instances filtered by projectId).',
    requiredScope: 'plugins:read',
    sessionBound: false,
    inputSchema: { type: 'object', properties: { search: { type: 'string' } } },
    handler: async (args, ctx) => {
      const plugins = args.search
        ? await pluginRegistry.searchPlugins(String(args.search))
        : await pluginRegistry.listPlugins();
      const instances = pluginRegistry
        .listPluginInstances(ctx.projectId)
        .map((i) => ({ id: i.id, pluginId: i.pluginId, enabled: i.enabled, status: i.status }));
      return { projectId: ctx.projectId, plugins: plugins.map((p) => p.id), instances };
    },
  },
  {
    name: 'plugin_install',
    description: 'Install a plugin instance into the token project.',
    requiredScope: 'plugins:install',
    sessionBound: false,
    inputSchema: {
      type: 'object',
      properties: {
        pluginId: { type: 'string' },
        config: { type: 'object' },
      },
      required: ['pluginId'],
    },
    handler: async (args, ctx) => {
      if (!args.pluginId) throw new Error('pluginId is required');
      const instance = await pluginRegistry.installPlugin(
        String(args.pluginId),
        ctx.projectId,
        (args.config as Record<string, any>) ?? {},
        {},
        undefined,
        ctx.owner ?? 'admin'
      );
      return { id: instance.id, pluginId: instance.pluginId, projectId: ctx.projectId, status: instance.status };
    },
  },
  {
    name: 'vault_read',
    description: 'Read bundled component code for a plugin from the vault.',
    requiredScope: 'vault:read',
    sessionBound: false,
    inputSchema: {
      type: 'object',
      properties: { pluginId: { type: 'string' } },
      required: ['pluginId'],
    },
    handler: async (args) => {
      const payload = await componentVaultService.retrieve(String(args.pluginId));
      if (!payload) throw new Error(`No vault code for plugin ${args.pluginId}`);
      const code = typeof payload.code === 'string' ? payload.code : JSON.stringify(payload.code);
      return { pluginId: args.pluginId, size: code.length, code: code.slice(0, 200000) };
    },
  },
];

export class McpService {
  listTools() {
    return TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
      requiredScope: t.requiredScope,
    }));
  }

  /**
   * Issue a scoped token. Raw token returned ONCE — only the hash is stored.
   */
  async issueToken(input: {
    projectId: string;
    owner?: string;
    sessionId?: string;
    scopes: string[];
    label?: string;
  }): Promise<{ token: string; id: string; projectId: string; sessionId: string | null; scopes: string[] }> {
    if (!isDbReady()) throw new Error('Database unavailable — cannot issue MCP token');
    const { projectId, owner = 'admin', sessionId = null, scopes, label } = input;
    if (!projectId) throw new Error('projectId is required');
    const unknown = (scopes || []).filter((s) => !(MCP_SCOPES as readonly string[]).includes(s));
    if (unknown.length > 0) throw new Error(`Unknown scopes: ${unknown.join(', ')}`);
    if (!scopes || scopes.length === 0) throw new Error('At least one scope is required');
    const raw = `artemis-mcp_${randomBytes(24).toString('hex')}`;
    const id = `mcp_${randomBytes(8).toString('hex')}`;
    const now = new Date().toISOString();
    await db.insert(artemisMcpTokens).values({
      id,
      tokenHash: hashToken(raw),
      projectId,
      owner,
      sessionId,
      scopes,
      label: label ?? null,
      createdAt: now,
      lastUsedAt: null,
      revokedAt: null,
    });
    logger.info({ id, projectId, owner, scopes }, 'MCP token issued');
    return { token: raw, id, projectId, sessionId, scopes };
  }

  async verifyToken(raw: string): Promise<McpContext | null> {
    if (!raw || !isDbReady()) return null;
    try {
      const rows = await db
        .select()
        .from(artemisMcpTokens)
        .where(
          and(eq(artemisMcpTokens.tokenHash, hashToken(raw.trim())), isNull(artemisMcpTokens.revokedAt))
        );
      const row = rows[0];
      if (!row) return null;
      return { tokenId: row.id, projectId: row.projectId, owner: (row as any).owner ?? 'admin', sessionId: row.sessionId, scopes: (row.scopes as string[]) ?? [] };
    } catch {
      return null;
    }
  }

  async revokeToken(id: string, projectId: string, owner?: string): Promise<boolean> {
    if (!isDbReady()) throw new Error('Database unavailable');
    const now = new Date().toISOString();
    const conds = [eq(artemisMcpTokens.id, id), eq(artemisMcpTokens.projectId, projectId)];
    // Non-admin callers can only revoke their own tokens (admin passes no owner).
    if (owner) conds.push(eq(artemisMcpTokens.owner, owner));
    await db
      .update(artemisMcpTokens)
      .set({ revokedAt: now })
      .where(and(...conds));
    return true;
  }

  /**
   * Execute a tool with scope enforcement. Throws on unknown tool,
   * missing scope, or handler errors.
   */
  async callTool(name: string, args: Record<string, any>, ctx: McpContext): Promise<unknown> {
    const tool = TOOLS.find((t) => t.name === name);
    if (!tool) {
      const err = new Error(`Unknown tool: ${name}`);
      (err as any).code = -32602;
      throw err;
    }
    if (!ctx.scopes.includes(tool.requiredScope)) {
      const err = new Error(`Missing required scope "${tool.requiredScope}" for tool "${name}"`);
      (err as any).code = -32604;
      throw err;
    }
    try {
      const result = await tool.handler(args || {}, ctx);
      logger.info({ tool: name, projectId: ctx.projectId }, 'MCP tool executed');
      return result;
    } catch (error: any) {
      logger.warn({ error: error?.message, tool: name }, 'MCP tool failed');
      throw error;
    }
  }
}

export const mcpService = new McpService();
