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
   * Resolve a usable API key for (projectId, provider).
   * Returns { key, source } or null when nothing is configured.
   */
  async resolveApiKey(
    projectId: string,
    provider: ProviderKind
  ): Promise<{ key: string; source: 'byok' | 'server' } | null> {
    // 1. Project BYOK (tenant-scoped lookup — never cross-project)
    if (isDbReady()) {
      try {
        const rows = await db
          .select()
          .from(artemisProviderKeys)
          .where(
            and(
              eq(artemisProviderKeys.projectId, projectId),
              eq(artemisProviderKeys.provider, provider)
            )
          );
        const row = rows.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
        if (row) {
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
   * Which providers are usable for a project (no key material returned).
   */
  async providerStatus(projectId: string): Promise<
    Array<{ provider: ProviderKind; source: 'byok' | 'server' | null; hint: string | null }>
  > {
    const out: Array<{ provider: ProviderKind; source: 'byok' | 'server' | null; hint: string | null }> = [];
    for (const provider of Object.keys(ENV_BY_PROVIDER) as ProviderKind[]) {
      const resolved = await this.resolveApiKey(projectId, provider);
      let hint: string | null = null;
      if (resolved?.source === 'byok' && isDbReady()) {
        try {
          const rows = await db
            .select()
            .from(artemisProviderKeys)
            .where(
              and(
                eq(artemisProviderKeys.projectId, projectId),
                eq(artemisProviderKeys.provider, provider)
              )
            );
          hint = rows[0]?.keyHint ?? null;
        } catch {
          hint = null;
        }
      } else if (resolved?.source === 'server') {
        hint = 'server key';
      }
      out.push({ provider, source: resolved?.source ?? null, hint });
    }
    return out;
  }

  /**
   * Store (or replace) a project's BYOK for a provider. Key is encrypted
   * before it touches the DB. Returns safe metadata only.
   */
  async storeByokKey(
    projectId: string,
    provider: ProviderKind,
    rawKey: string,
    label?: string
  ): Promise<{ id: string; provider: ProviderKind; hint: string }> {
    if (!isDbReady()) throw new Error('Database unavailable — cannot store provider key');
    const key = rawKey.trim();
    if (key.length < 8) throw new Error('API key looks too short');
    const now = new Date().toISOString();
    const id = `pk_${randomBytes(8).toString('hex')}`;
    const hint = keyHint(key);
    // One active key per (project, provider): delete previous, insert new
    await db
      .delete(artemisProviderKeys)
      .where(
        and(eq(artemisProviderKeys.projectId, projectId), eq(artemisProviderKeys.provider, provider))
      );
    await db.insert(artemisProviderKeys).values({
      id,
      projectId,
      provider,
      label: label ?? null,
      encryptedKey: encryptSecret(key),
      keyHint: hint,
      createdAt: now,
      updatedAt: now,
    });
    logger.info({ projectId, provider, hint }, 'BYOK stored');
    return { id, provider, hint };
  }

  async deleteByokKey(projectId: string, provider: ProviderKind): Promise<boolean> {
    if (!isDbReady()) throw new Error('Database unavailable');
    await db
      .delete(artemisProviderKeys)
      .where(
        and(eq(artemisProviderKeys.projectId, projectId), eq(artemisProviderKeys.provider, provider))
      );
    logger.info({ projectId, provider }, 'BYOK deleted');
    return true;
  }

  // ---------------------------------------------------------------- chat

  /**
   * Non-streaming chat. Returns normalized { content, usage }.
   */
  async chat(req: ChatRequest): Promise<NormalizedResponse> {
    const resolved = await this.resolveApiKey(req.projectId, req.provider);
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
    switch (req.provider) {
      case 'anthropic':
        return this.chatAnthropic(req, resolved.key);
      case 'google':
        return this.chatGoogle(req, resolved.key);
      case 'openai':
      default:
        return this.chatOpenAiCompatible(req, resolved.key);
    }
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
    const resolved = await this.resolveApiKey(req.projectId, req.provider);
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
    return { content: full, usage: null, raw: { streamed: true } };
  }
}

export const aiGateway = new AiProviderGateway();
