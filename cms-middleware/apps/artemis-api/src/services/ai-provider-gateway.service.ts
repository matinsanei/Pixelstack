/**
 * @fileoverview AI Provider Gateway — server-side chat completions
 * @module services/ai-provider-gateway.service
 *
 * WHY: browsers must never hold provider keys or speak provider-specific
 * protocols (the old api.js did both — keys in localStorage, hand-rolled
 * Anthropic/Google shapes,one of them wrong). All chat flows through here:
 *
 *   browser → POST /api/ai/chat → gateway → provider
 *
 * Supported provider kinds:
 *  - "openai"      OpenAI + any OpenAI-compatible baseURL (DeepSeek, Ollama, vLLM…)
 *  - "anthropic"   Native Anthropic Messages API (x-api-key + anthropic-version)
 *  - "google"      Native Gemini generateContent API
 *
 * Key resolution per (projectId, provider):
 *  1. Project BYOK row (artemis_provider_keys, AES-256-GCM) — user's own key
 *  2. Server env fallback (OPENAI_API_KEY / ANTHROPIC_API_KEY / GOOGLE_API_KEY)
 *  3. Otherwise: 402-style error (no key configured — never a key leak)
 *
 * Multi-tenancy: every call is scoped by projectId. BYOK rows are looked up
 * by (projectId, provider) — a project can never resolve another project's key.
 */

import { randomBytes } from 'crypto';
import { logger } from '../config/logger.js';
import { db, getConnectionInfo } from '../db/connection.js';
import { artemisProviderKeys } from '../db/schema.js';
import { and, eq } from 'drizzle-orm';
import { encryptSecret, decryptSecret, keyHint, redactSecrets } from './vault-crypto.service.js';
import { checkQuota, addUsage } from './grants.service.js';

export type ProviderKind = 'openai' | 'anthropic' | 'google';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | Array<{ type: string; text?: string; image_url?: { url: string } }>;
}

export interface ChatParams {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
}

export interface ChatRequest {
  projectId: string;
  provider: ProviderKind;
  model: string;
  /** Custom OpenAI-compatible base URL (e.g. Ollama/vLLM). Ignored for anthropic/google. */
  baseUrl?: string;
  messages: ChatMessage[];
  params?: ChatParams;
  stream?: boolean;
  /** Multitenancy: beneficiary owner id + whether quota is bypassed. */
  owner?: string;
  isAdmin?: boolean;
}

export interface NormalizedResponse {
  content: string;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number } | null;
  raw: unknown;
}

const ENV_BY_PROVIDER: Record<ProviderKind, string[]> = {
  openai: ['OPENAI_API_KEY'],
  anthropic: ['ANTHROPIC_API_KEY'],
  google: ['GOOGLE_API_KEY', 'GEMINI_API_KEY'],
};

const DEFAULT_BASE_URL: Record<ProviderKind, string> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  google: 'https://generativelanguage.googleapis.com/v1beta',
};

function isDbReady(): boolean {
  try {
    return getConnectionInfo().connected === true;
  } catch {
    return false;
  }
}

function messageText(content: ChatMessage['content']): string {
  if (typeof content === 'string') return content;
  return (content || []).map((p) => (typeof p === 'object' && p.text ? p.text : '')).join('');
}

/** Normalize an endpoint for slot matching (trailing slashes, case). */
export function normalizeEndpoint(url?: string | null): string | null {
  const s = (url || '').trim().replace(/\/+$/, '');
  return s || null;
}

/** True when the endpoint is the provider's default (→ default slot). */
function isDefaultEndpoint(provider: ProviderKind, baseUrl?: string | null): boolean {
  const norm = normalizeEndpoint(baseUrl);
  if (!norm) return true;
  return norm.toLowerCase() === DEFAULT_BASE_URL[provider].toLowerCase();
}

/** Rough token estimate for streams (usage unknown until close). ~4 chars/token. */
function estimateTokens(content: string): number {
  if (!content) return 0;
  return Math.max(1, Math.ceil(content.length / 4));
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 60000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function providerError(status: number, body: string): Error {
  let detail = body.slice(0, 500);
  try {
    const parsed = JSON.parse(body);
    detail =
      parsed?.error?.message || parsed?.error?.text || parsed?.error || parsed?.message || detail;
  } catch {
    /* keep raw */
  }
  const err = new Error(`Provider request failed (${status}): ${detail}`);
  (err as any).status = status;
  return err;
}

export class AiProviderGateway {
  // ---------------------------------------------------------------- keys

  /**
   * Resolve a usable API key for (owner, projectId, provider).
   * Returns { key, source } or null when nothing is configured.
   * Owner-scoped: a user can only resolve their own BYOK (or keys an
   * admin granted to them). Quota is enforced before any resolution —
   * including the shared server env fallback.
   */
  async resolveApiKey(
    projectId: string,
    provider: ProviderKind,
    owner = 'admin',
    isAdmin = false,
    enforceQuota = true,
    baseUrl?: string | null
  ): Promise<{ key: string; source: 'byok' | 'server' } | null> {
    if (enforceQuota) await checkQuota(owner, isAdmin);
    // 1. Owner BYOK (tenant-scoped lookup — never cross-owner).
    //    Endpoint-scoped: exact endpoint slot first, then provider default.
    if (isDbReady()) {
      try {
        const rows = await db
          .select()
          .from(artemisProviderKeys)
          .where(
            and(
              eq(artemisProviderKeys.projectId, projectId),
              eq(artemisProviderKeys.provider, provider),
              eq(artemisProviderKeys.owner, owner)
            )
          );
        const wantDefault = isDefaultEndpoint(provider, baseUrl);
        const norm = normalizeEndpoint(baseUrl);
        const ordered = [...rows].sort((a, b) => {
          const aHit = wantDefault ? !a.baseUrl : a.baseUrl === norm;
          const bHit = wantDefault ? !b.baseUrl : b.baseUrl === norm;
          if (aHit !== bHit) return aHit ? -1 : 1;
          return (a.updatedAt < b.updatedAt ? 1 : -1);
        });
        const row = ordered[0];
        // Only accept the row when it actually matches the wanted slot:
        // an endpoint-specific request must not fall back to a DIFFERENT
        // endpoint's key (wrong key = provider 401 either way, but explicit).
        const usable =
          row &&
          (wantDefault
            ? !row.baseUrl || row.baseUrl === normalizeEndpoint(DEFAULT_BASE_URL[provider])
            : row.baseUrl === norm || (!row.baseUrl && rows.length === 1));
        if (usable) {
          try {
            const key = decryptSecret(row.encryptedKey);
            if (key) return { key, source: 'byok' };
          } catch (error) {
            logger.error({ error, projectId, provider }, 'BYOK decrypt failed (tamper or key rotation?)');
          }
        }
      } catch (error) {
        logger.warn({ error }, 'BYOK lookup failed — falling back to env');
      }
    }
    // 2. Server-wide env fallback (platform subscription / shared key)
    for (const envName of ENV_BY_PROVIDER[provider]) {
      const key = (process.env[envName] || '').trim();
      if (key) return { key, source: 'server' };
    }
    return null;
  }

  /**
   * Which providers are usable for an owner+project (no key material returned).
   * `slots` lists every stored endpoint slot for the provider kind.
   */
  async providerStatus(projectId: string, owner = 'admin', isAdmin = false): Promise<
    Array<{ provider: ProviderKind; source: 'byok' | 'server' | null; hint: string | null; slots: { baseUrl: string | null; hint: string | null }[] }>
  > {
    const out: Array<{ provider: ProviderKind; source: 'byok' | 'server' | null; hint: string | null; slots: { baseUrl: string | null; hint: string | null }[] }> = [];
    for (const provider of Object.keys(ENV_BY_PROVIDER) as ProviderKind[]) {
      // STATUS is endpoint-AGNOSTIC: a key stored under ANY endpoint slot
      // marks the provider connected and is listed. (resolveApiKey's strict
      // per-endpoint matching stays for actual chat resolution.)
      let source: 'byok' | 'server' | null = null;
      let hint: string | null = null;
      let slots: { baseUrl: string | null; hint: string | null }[] = [];
      if (isDbReady()) {
        try {
          const rows = await db
            .select()
            .from(artemisProviderKeys)
            .where(
              and(
                eq(artemisProviderKeys.projectId, projectId),
                eq(artemisProviderKeys.provider, provider),
                eq(artemisProviderKeys.owner, owner)
              )
            );
          if (rows.length > 0) {
            source = 'byok';
            slots = rows.map((r) => ({ baseUrl: r.baseUrl ?? null, hint: r.keyHint ?? null }));
            hint = rows[0]?.keyHint ?? null;
          }
        } catch (error) {
          logger.warn({ error, provider }, 'providerStatus BYOK listing failed');
        }
      }
      if (!source) {
        for (const envName of ENV_BY_PROVIDER[provider]) {
          const key = (process.env[envName] || '').trim();
          if (key) {
            source = 'server';
            hint = 'server key';
            break;
          }
        }
      }
      out.push({ provider, source, hint, slots });
    }
    return out;
  }

  /**
   * Store (or replace) a beneficiary's BYOK for a provider. Key is encrypted
   * before it touches the DB. Returns safe metadata only.
   */
  async storeByokKey(
    projectId: string,
    provider: ProviderKind,
    rawKey: string,
    label?: string,
    owner = 'admin',
    grantedBy?: string,
    baseUrl?: string | null
  ): Promise<{ id: string; provider: ProviderKind; hint: string; baseUrl: string | null }> {
    if (!isDbReady()) throw new Error('Database unavailable — cannot store provider key');
    const key = rawKey.trim();
    if (key.length < 8) throw new Error('API key looks too short');
    // Default-endpoint keys live in the NULL slot (legacy + shared).
    const slot = isDefaultEndpoint(provider, baseUrl) ? null : normalizeEndpoint(baseUrl);
    const now = new Date().toISOString();
    const id = `pk_${randomBytes(8).toString('hex')}`;
    const hint = keyHint(key);
    // One active key per (owner, project, provider, endpoint slot).
    const existing = await db
      .select({ id: artemisProviderKeys.id, baseUrl: artemisProviderKeys.baseUrl })
      .from(artemisProviderKeys)
      .where(
        and(
          eq(artemisProviderKeys.projectId, projectId),
          eq(artemisProviderKeys.provider, provider),
          eq(artemisProviderKeys.owner, owner)
        )
      );
    for (const row of existing) {
      const rowSlot = row.baseUrl ?? null;
      if (rowSlot === slot) {
        await db.delete(artemisProviderKeys).where(eq(artemisProviderKeys.id, row.id));
      }
    }
    await db.insert(artemisProviderKeys).values({
      id,
      projectId,
      provider,
      owner,
      grantedBy: grantedBy ?? null,
      baseUrl: slot,
      label: label ?? null,
      encryptedKey: encryptSecret(key),
      keyHint: hint,
      createdAt: now,
      updatedAt: now,
    });
    logger.info({ projectId, provider, owner, baseUrl: slot ?? '(default)', hint }, 'BYOK stored');
    return { id, provider, hint, baseUrl: slot };
  }

  async deleteByokKey(projectId: string, provider: ProviderKind, owner = 'admin', baseUrl?: string | null): Promise<boolean> {
    if (!isDbReady()) throw new Error('Database unavailable');
    const slot = isDefaultEndpoint(provider, baseUrl) ? null : normalizeEndpoint(baseUrl);
    const existing = await db
      .select({ id: artemisProviderKeys.id, baseUrl: artemisProviderKeys.baseUrl })
      .from(artemisProviderKeys)
      .where(
        and(
          eq(artemisProviderKeys.projectId, projectId),
          eq(artemisProviderKeys.provider, provider),
          eq(artemisProviderKeys.owner, owner)
        )
      );
    for (const row of existing) {
      if ((row.baseUrl ?? null) === slot) {
        await db.delete(artemisProviderKeys).where(eq(artemisProviderKeys.id, row.id));
      }
    }
    logger.info({ projectId, provider, owner, baseUrl: slot ?? '(default)' }, 'BYOK deleted');
    return true;
  }

  // ---------------------------------------------------------------- chat

  /**
   * Non-streaming chat. Returns normalized { content, usage }.
   */
  async chat(req: ChatRequest): Promise<NormalizedResponse> {
    const owner = req.owner ?? 'admin';
    const admin = req.isAdmin ?? false;
    const resolved = await this.resolveApiKey(req.projectId, req.provider, owner, admin, true, req.baseUrl);
    if (!resolved) {
      const err = new Error(
        `No API key configured for provider "${req.provider}" (project "${req.projectId}"). Add one in AI Settings (BYOK) or set ${ENV_BY_PROVIDER[req.provider][0]} on the server.`
      );
      (err as any).status = 402;
      throw err;
    }
    logger.info(
      redactSecrets({ projectId: req.projectId, provider: req.provider, model: req.model, source: resolved.source }),
      'AI chat request'
    );
    let result: NormalizedResponse;
    switch (req.provider) {
      case 'anthropic':
        result = await this.chatAnthropic(req, resolved.key);
        break;
      case 'google':
        result = await this.chatGoogle(req, resolved.key);
        break;
      case 'openai':
      default:
        result = await this.chatOpenAiCompatible(req, resolved.key);
        break;
    }
    await addUsage(owner, result.usage?.total_tokens ?? estimateTokens(result.content)).catch((e) =>
      logger.warn({ error: e?.message }, 'quota accounting failed')
    );
    return result;
  }

  private buildOpenAiBody(req: ChatRequest) {
    const p = req.params ?? {};
    return {
      model: req.model,
      messages: req.messages,
      ...(p.temperature !== undefined ? { temperature: p.temperature } : {}),
      ...(p.maxTokens !== undefined ? { max_tokens: p.maxTokens } : {}),
      ...(p.topP !== undefined ? { top_p: p.topP } : {}),
      ...(p.frequencyPenalty !== undefined ? { frequency_penalty: p.frequencyPenalty } : {}),
      ...(p.presencePenalty !== undefined ? { presence_penalty: p.presencePenalty } : {}),
      stream: false,
    };
  }

  private async chatOpenAiCompatible(req: ChatRequest, apiKey: string): Promise<NormalizedResponse> {
    const base = (req.baseUrl || DEFAULT_BASE_URL.openai).replace(/\/+$/, '');
    const res = await fetchWithTimeout(
      `${base}/chat/completions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(this.buildOpenAiBody(req)),
      }
    );
    if (!res.ok) throw providerError(res.status, await res.text());
    const data = (await res.json()) as any;
    const choice = data?.choices?.[0];
    const content =
      typeof choice?.message?.content === 'string'
        ? choice.message.content
        : JSON.stringify(choice?.message?.content ?? '');
    return {
      content: content || '',
      usage: data?.usage
        ? {
            prompt_tokens: data.usage.prompt_tokens ?? 0,
            completion_tokens: data.usage.completion_tokens ?? 0,
            total_tokens: data.usage.total_tokens ?? 0,
          }
        : null,
      raw: data,
    };
  }

  private async chatAnthropic(req: ChatRequest, apiKey: string): Promise<NormalizedResponse> {
    const p = req.params ?? {};
    const system = req.messages.filter((m) => m.role === 'system').map((m) => messageText(m.content)).join('\n\n');
    const messages = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: messageText(m.content) }));
    const res = await fetchWithTimeout(
      `${DEFAULT_BASE_URL.anthropic}/v1/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: req.model,
          max_tokens: p.maxTokens ?? 4096,
          ...(system ? { system } : {}),
          messages,
          ...(p.temperature !== undefined ? { temperature: p.temperature } : {}),
          ...(p.topP !== undefined ? { top_p: p.topP } : {}),
        }),
      }
    );
    if (!res.ok) throw providerError(res.status, await res.text());
    const data = (await res.json()) as any;
    const content = Array.isArray(data?.content)
      ? data.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
      : '';
    return {
      content,
      usage: data?.usage
        ? {
            prompt_tokens: data.usage.input_tokens ?? 0,
            completion_tokens: data.usage.output_tokens ?? 0,
            total_tokens: (data.usage.input_tokens ?? 0) + (data.usage.output_tokens ?? 0),
          }
        : null,
      raw: data,
    };
  }

  private async chatGoogle(req: ChatRequest, apiKey: string): Promise<NormalizedResponse> {
    const p = req.params ?? {};
    const system = req.messages.filter((m) => m.role === 'system').map((m) => messageText(m.content)).join('\n\n');
    const contents = req.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: messageText(m.content) }],
      }));
    const res = await fetchWithTimeout(
      `${DEFAULT_BASE_URL.google}/models/${encodeURIComponent(req.model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
          ...((p.temperature !== undefined || p.maxTokens !== undefined || p.topP !== undefined)
            ? {
                generationConfig: {
                  ...(p.temperature !== undefined ? { temperature: p.temperature } : {}),
                  ...(p.maxTokens !== undefined ? { maxOutputTokens: p.maxTokens } : {}),
                  ...(p.topP !== undefined ? { topP: p.topP } : {}),
                },
              }
            : {}),
        }),
      }
    );
    if (!res.ok) throw providerError(res.status, await res.text());
    const data = (await res.json()) as any;
    const candidate = (data?.candidates || [])[0];
    const text = (candidate?.content?.parts || []).filter((x: any) => x.text).map((x: any) => x.text).join('');
    const usage = data?.usageMetadata || {};
    return {
      content: text,
      usage: {
        prompt_tokens: usage.promptTokenCount ?? 0,
        completion_tokens: usage.candidatesTokenCount ?? 0,
        total_tokens: usage.totalTokenCount ?? 0,
      },
      raw: data,
    };
  }

  /**
   * Streaming chat — OpenAI-compatible SSE only (covers openai + most
   * compatible servers). Anthropic/Google stream via non-streaming fallback.
   * Calls onToken for each delta, resolves with the full normalized response.
   */
  async chatStream(req: ChatRequest, onToken: (delta: string) => void): Promise<NormalizedResponse> {
    if (req.provider !== 'openai') {
      const full = await this.chat({ ...req, stream: false });
      if (full.content) onToken(full.content);
      return full;
    }
    const owner = req.owner ?? 'admin';
    const admin = req.isAdmin ?? false;
    const resolved = await this.resolveApiKey(req.projectId, req.provider, owner, admin, true, req.baseUrl);
    if (!resolved) {
      const err = new Error(`No API key configured for provider "openai" (project "${req.projectId}").`);
      (err as any).status = 402;
      throw err;
    }
    const base = (req.baseUrl || DEFAULT_BASE_URL.openai).replace(/\/+$/, '');
    const res = await fetchWithTimeout(
      `${base}/chat/completions`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resolved.key}` },
        body: JSON.stringify({ ...this.buildOpenAiBody(req), stream: true }),
      },
      120000
    );
    if (!res.ok || !res.body) throw providerError(res.status, await res.text().catch(() => ''));
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith('data:')) continue;
        const payload = t.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const evt = JSON.parse(payload);
          const delta = evt?.choices?.[0]?.delta?.content || '';
          if (delta) {
            full += delta;
            onToken(delta);
          }
        } catch {
          /* partial chunk — ignore */
        }
      }
    }
    // Streams report no provider usage — account by estimate (non-admins only matters; checkQuota ran up front).
    await addUsage(owner, estimateTokens(full)).catch((e) =>
      logger.warn({ error: e?.message }, 'quota accounting failed')
    );
    return { content: full, usage: null, raw: { streamed: true } };
  }
}

export const aiGateway = new AiProviderGateway();
