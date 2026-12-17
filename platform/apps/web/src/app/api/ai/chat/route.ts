import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import net from 'node:net';
import tls from 'node:tls';

const MODEL_MAP: Record<string, string> = {
  'gemini-2-5-pro': 'gemini-3.5-flash-preview',
  'gpt-4o': 'gemini-3-flash-preview',
  'claude-3-7-sonnet': 'gemini-3-flash-preview',
  'deepseek-r1': 'gemini-3.5-flash-lite',
  'llama-3-3-70b': 'gemini-3.5-flash-lite',
  'gpt-4o-mini': 'gemini-3.5-flash-lite',
};

const MAX_MESSAGES = 30;
const MAX_CONTENT_CHARS = 8000;
const MAX_BODY_BYTES = 256 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 20;
const AUTH_TIMEOUT_MS = 10_000;
const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';
const ipHits = new Map<string, { count: number; resetAt: number }>();

function encodeRespCommand(parts: string[]): string {
  return `*${parts.length}\r\n` + parts.map((p) => `$${Buffer.byteLength(p, 'utf8')}\r\n${p}\r\n`).join('');
}

async function redisAtomicRateLimit(ip: string): Promise<boolean | null> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(redisUrl);
  } catch {
    return null;
  }
  const host = parsed.hostname || '127.0.0.1';
  const port = Number(parsed.port || (parsed.protocol === 'rediss:' ? 6380 : 6379));
  const password = parsed.password ? decodeURIComponent(parsed.password) : '';
  const username = parsed.username ? decodeURIComponent(parsed.username) : '';
  const dbIndex = parsed.pathname && parsed.pathname.length > 1 ? parsed.pathname.slice(1) : '';
  const key = `rl:ai-chat:${ip}`;
  const lua = "local c = redis.call('INCR', KEYS[1]); if c == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end; return c";

  return new Promise((resolve) => {
    let settled = false;
    const done = (val: boolean | null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(val);
    };
    const socket =
      parsed.protocol === 'rediss:'
        ? tls.connect({ host, port, servername: host })
        : net.createConnection({ host, port });

    const timer = setTimeout(() => done(null), 500);
    let buffer = '';
    let expectedResponses = 1;

    socket.on('error', () => {
      clearTimeout(timer);
      done(null);
    });

    socket.on('connect', () => {
      let cmds = '';
      if (password) {
        cmds += encodeRespCommand(username ? ['AUTH', username, password] : ['AUTH', password]);
        expectedResponses += 1;
      }
      if (dbIndex && dbIndex !== '0') {
        cmds += encodeRespCommand(['SELECT', dbIndex]);
        expectedResponses += 1;
      }
      cmds += encodeRespCommand(['EVAL', lua, '1', key, String(RATE_LIMIT_WINDOW_MS)]);
      socket.write(cmds);
    });

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\r\n');
      if (lines.length - 1 < expectedResponses) return;
      clearTimeout(timer);
      const lastLine = lines[expectedResponses - 1];
      if (lastLine?.startsWith(':')) {
        const count = Number(lastLine.slice(1));
        done(Number.isFinite(count) ? count > RATE_LIMIT_MAX_REQ : null);
      } else {
        done(null);
      }
    });
  });
}

async function isRateLimited(ip: string): Promise<boolean | 'unavailable'> {
  if (process.env.REDIS_URL) {
    const sharedResult = await redisAtomicRateLimit(ip);
    if (sharedResult === null) return 'unavailable';
    return sharedResult;
  }

  const now = Date.now();
  if (ipHits.size >= 1000) {
    for (const [k, v] of ipHits.entries()) {
      if (now > v.resetAt) ipHits.delete(k);
    }
    while (ipHits.size >= 5000) {
      const oldestKey = ipHits.keys().next().value;
      if (oldestKey === undefined) break;
      ipHits.delete(oldestKey);
    }
  }
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX_REQ;
}

export async function POST(req: Request) {
  const cookieStore = await cookies();
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const sessionToken =
    bearerToken ||
    cookieStore.get('session-token')?.value ||
    cookieStore.get('accessToken')?.value ||
    '';
  if (!sessionToken) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const clientIp =
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ||
    'unknown';
  const rateLimitState = await isRateLimited(clientIp);
  if (rateLimitState === 'unavailable') {
    return NextResponse.json({ error: 'Rate limit service unavailable' }, { status: 503 });
  }
  if (rateLimitState) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    return NextResponse.json({
      text: 'Mocked AI response (NEXT_PUBLIC_MOCKED=1).',
      mocked: true,
    });
  }

  {
    const authController = new AbortController();
    const authTimeout = setTimeout(() => authController.abort(), AUTH_TIMEOUT_MS);
    const authHeaders: Record<string, string> = {
      Authorization: `Bearer ${sessionToken}`,
    };
    const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
    if (forwardedHost) authHeaders['x-forwarded-host'] = forwardedHost;
    const forwardedProto = req.headers.get('x-forwarded-proto');
    if (forwardedProto) authHeaders['x-forwarded-proto'] = forwardedProto;
    const shopId = req.headers.get('x-shop-id');
    if (shopId) authHeaders['x-shop-id'] = shopId;

    try {
      const meRes = await fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: authHeaders,
        cache: 'no-store',
        signal: authController.signal,
      });
      if (!meRes.ok) {
        return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: 'Authentication service unavailable' }, { status: 503 });
    } finally {
      clearTimeout(authTimeout);
    }
  }

  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Request body too large' }, { status: 413 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured in .env.local' },
      { status: 500 },
    );
  }

  let body: {
    modelId?: string;
    systemPrompt?: string;
    messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
  };

  try {
    let rawText = '';
    if (req.body) {
      const reader = req.body.getReader();
      const decoder = new TextDecoder();
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_BODY_BYTES) {
          await reader.cancel();
          return NextResponse.json({ error: 'Request body too large' }, { status: 413 });
        }
        rawText += decoder.decode(value, { stream: true });
      }
      rawText += decoder.decode();
    } else {
      rawText = await req.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
        return NextResponse.json({ error: 'Request body too large' }, { status: 413 });
      }
    }
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (
    body.systemPrompt !== undefined &&
    (typeof body.systemPrompt !== 'string' || body.systemPrompt.length > MAX_CONTENT_CHARS)
  ) {
    return NextResponse.json(
      { error: `systemPrompt must be a string <= ${MAX_CONTENT_CHARS} chars` },
      { status: 400 },
    );
  }

  const messages = body.messages || [];
  if (messages.length === 0 || messages.length > MAX_MESSAGES) {
    return NextResponse.json(
      { error: `messages array must contain 1..${MAX_MESSAGES} items` },
      { status: 400 },
    );
  }
  for (const m of messages) {
    if (typeof m?.content !== 'string' || m.content.length > MAX_CONTENT_CHARS) {
      return NextResponse.json(
        { error: `Each message content must be <= ${MAX_CONTENT_CHARS} chars` },
        { status: 400 },
      );
    }
  }

  const targetModel = MODEL_MAP[body.modelId || ''] || 'gemini-3.5-flash-lite';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const payload: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: 0.7,
    },
  };

  if (body.systemPrompt?.trim()) {
    payload.systemInstruction = {
      parts: [{ text: body.systemPrompt.trim() }],
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  const startedAt = Date.now();

  try {
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!upstream.ok || !upstream.body) {
      await upstream.text().catch(() => '');
      return NextResponse.json(
        { error: `Gemini API error (${upstream.status})` },
        { status: upstream.status || 502 },
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(streamController) {
        const reader = upstream.body!.getReader();
        let buffer = '';
        let promptTokens = 0;
        let completionTokens = 0;

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith('data:')) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr || jsonStr === '[DONE]') continue;

              try {
                const parsed = JSON.parse(jsonStr);
                const text =
                  parsed?.candidates?.[0]?.content?.parts
                    ?.map((p: { text?: string }) => p.text || '')
                    .join('') || '';
                if (parsed?.usageMetadata) {
                  promptTokens = parsed.usageMetadata.promptTokenCount || promptTokens;
                  completionTokens =
                    parsed.usageMetadata.candidatesTokenCount || completionTokens;
                }
                if (text) {
                  streamController.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ text })}\n\n`),
                  );
                }
              } catch {
                // Ignore partial JSON lines
              }
            }
          }

          streamController.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                done: true,
                model: targetModel,
                latencyMs: Date.now() - startedAt,
                promptTokens,
                completionTokens,
              })}\n\n`,
            ),
          );
          streamController.close();
        } catch (err) {
          streamController.error(err);
        } finally {
          clearTimeout(timeout);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    clearTimeout(timeout);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upstream request failed' },
      { status: 502 },
    );
  }
}
