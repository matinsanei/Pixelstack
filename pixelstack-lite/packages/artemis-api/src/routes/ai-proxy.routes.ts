import { Router, Request, Response } from 'express';

const router = Router();

// ─── Detect provider from endpoint URL ───────────────────────
function detectProvider(endpoint: string): 'google' | 'openai' {
  const url = endpoint.toLowerCase();
  if (url.includes('generativelanguage.googleapis.com')) return 'google';
  return 'openai';
}

// ─── Translate localhost to host gateway for Docker ──────────
function translateEndpoint(endpoint: string): string {
  return endpoint
    .replace(/localhost(?=[:/])/, '172.18.0.1')
    .replace(/127\.0\.0\.1(?=[:/])/, '172.18.0.1');
}

// ─── Convert OpenAI messages to Google Gemini contents ────────
function openaiToGemini(body: any): any {
  const contents: any[] = [];

  for (const msg of body.messages || []) {
    if (msg.role === 'system') {
      // Gemini uses systemInstruction instead of system message
      continue;
    }

    let text = '';
    if (typeof msg.content === 'string') {
      text = msg.content;
    } else if (Array.isArray(msg.content)) {
      // Handle multimodal content
      const parts: any[] = [];
      for (const part of msg.content) {
        if (part.type === 'text') {
          parts.push({ text: part.text });
        } else if (part.type === 'image_url') {
          const url = part.image_url?.url || '';
          if (url.startsWith('data:')) {
            const match = url.match(/^data:([^;]+);base64,(.+)$/);
            if (match) {
              parts.push({
                inlineData: { mimeType: match[1], data: match[2] },
              });
            }
          } else {
            parts.push({ fileData: { mimeType: 'image/jpeg', fileUri: url } });
          }
        }
      }
      if (parts.length > 0) {
        contents.push({ role: msg.role === 'assistant' ? 'model' : 'user', parts });
        continue;
      }
      text = msg.content.map((p: any) => p.text || '').join('');
    }

    if (text) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      });
    }
  }

  const geminiBody: any = { contents };

  // Extract system instruction
  const systemMsg = (body.messages || []).find((m: any) => m.role === 'system');
  if (systemMsg) {
    geminiBody.systemInstruction = {
      parts: [{ text: typeof systemMsg.content === 'string' ? systemMsg.content : '' }],
    };
  }

  // Generation config
  const generationConfig: any = {};
  if (body.temperature !== undefined) generationConfig.temperature = body.temperature;
  if (body.max_tokens !== undefined) generationConfig.maxOutputTokens = body.max_tokens;
  if (body.top_p !== undefined) generationConfig.topP = body.top_p;
  if (body.frequency_penalty !== undefined) generationConfig.frequencyPenalty = body.frequency_penalty;
  if (body.presence_penalty !== undefined) generationConfig.presencePenalty = body.presence_penalty;
  if (Object.keys(generationConfig).length > 0) {
    geminiBody.generationConfig = generationConfig;
  }

  return geminiBody;
}

// ─── Convert Google Gemini response to OpenAI format ─────────
function geminiToOpenai(geminiData: any): any {
  const candidates = geminiData.candidates || [];
  const candidate = candidates[0];
  const parts = candidate?.content?.parts || [];
  const text = parts.filter((p: any) => p.text).map((p: any) => p.text).join('');

  const usageMetadata = geminiData.usageMetadata || {};

  return {
    id: geminiData.name || `gemini-${Date.now()}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: geminiData.modelVersion || 'gemini',
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: text,
        },
        finish_reason: candidate?.finishReason === 'STOP' ? 'stop' : 'length',
      },
    ],
    usage: {
      prompt_tokens: usageMetadata.promptTokenCount || 0,
      completion_tokens: usageMetadata.candidatesTokenCount || 0,
      total_tokens: usageMetadata.totalTokenCount || 0,
    },
  };
}

// ─── Convert Google Gemini streaming chunk to OpenAI SSE ──────
function geminiStreamChunkToOpenai(chunk: any): any {
  const candidates = chunk.candidates || [];
  const candidate = candidates[0];
  const parts = candidate?.content?.parts || [];
  const text = parts.filter((p: any) => p.text).map((p: any) => p.text).join('');

  const finishReason = candidate?.finishReason === 'STOP' ? 'stop' : null;

  return {
    choices: [
      {
        delta: { content: text || undefined },
        finish_reason: finishReason,
      },
    ],
  };
}

router.post('/chat', async (req: Request, res: Response) => {
  const { endpoint, apiKey, body } = req.body;

  if (!endpoint || !body) {
    res.status(400).json({ error: 'endpoint and body are required' });
    return;
  }

  const provider = detectProvider(endpoint);

  try {
    if (provider === 'google') {
      await handleGoogleRequest(endpoint, apiKey, body, res);
    } else {
      await handleOpenAIRequest(endpoint, apiKey, body, res);
    }
  } catch (error: any) {
    console.error('[AI Proxy] Error:', error.message);
    res.status(500).json({ error: error.message || 'Proxy request failed' });
  }
});

// ─── Google Gemini Handler ────────────────────────────────────
async function handleGoogleRequest(
  endpoint: string,
  apiKey: string,
  body: any,
  res: Response,
) {
  const modelId = body.model || 'gemini-2.0-flash';

  // Build the Google API URL
  const baseUrl = endpoint.replace(/\/+$/, '');
  const isInteractions = body.stream === true;

  let url: string;
  if (isInteractions) {
    url = `${baseUrl}/models/${modelId}:streamGenerateContent?alt=sse&key=${apiKey}`;
  } else {
    url = `${baseUrl}/models/${modelId}:generateContent?key=${apiKey}`;
  }

  const geminiBody = openaiToGemini(body);

  if (body.stream) {
    // ─── Streaming: use non-stream internally, convert to SSE ───
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    try {
      // Always fetch non-streaming for reliability
      const nonStreamUrl = `${baseUrl}/models/${modelId}:generateContent?key=${apiKey}`;
      const upstream = await fetch(nonStreamUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(geminiBody),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!upstream.ok) {
        const text = await upstream.text();
        res.status(upstream.status).json({
          error: `Google API error ${upstream.status}`,
          details: text,
        });
        return;
      }

      const geminiData = await upstream.json();
      const openaiData = geminiToOpenai(geminiData);
      const content = openaiData.choices?.[0]?.message?.content || '';

      // Emit as SSE
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: null }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: openaiData.usage })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error: any) {
      clearTimeout(timeout);
      if (error.name === 'AbortError') {
        res.write(`data: ${JSON.stringify({ error: 'Request timed out' })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      } else {
        throw error;
      }
    }
  } else {
    // ─── Non-streaming ──────────────────────────────────────
    const upstream = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(geminiBody),
    });

    if (!upstream.ok) {
      const text = await upstream.text();
      res.status(upstream.status).json({
        error: `Google API error ${upstream.status}`,
        details: text,
      });
      return;
    }

    const geminiData = await upstream.json();
    const openaiData = geminiToOpenai(geminiData);
    res.json(openaiData);
  }
}

// ─── OpenAI-compatible Handler ────────────────────────────────
async function handleOpenAIRequest(
  endpoint: string,
  apiKey: string,
  body: any,
  res: Response,
) {
  const translatedEndpoint = translateEndpoint(endpoint);
  const url = `${translatedEndpoint.replace(/\/+$/, '')}/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  if (body.stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    // ─── Real streaming passthrough for local endpoints ──────
    const isLocal = translatedEndpoint.includes('172.18.0.1') || translatedEndpoint.includes('127.0.0.1');

    if (isLocal) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

      try {
        // Disable compression for this response
        res.setHeader('Content-Encoding', 'identity');
        res.flushHeaders();

        const upstream = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!upstream.ok) {
          const text = await upstream.text();
          res.status(upstream.status).json({ error: `Upstream error ${upstream.status}`, details: text });
          return;
        }

        const reader = upstream.body?.getReader();
        if (!reader) { res.end(); return; }

        const decoder = new TextDecoder();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            res.write(chunk);
            if (typeof res.flush === 'function') res.flush();
          }
        } catch {}
        res.end();
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          res.write('data: [DONE]\n\n');
          res.end();
        } else {
          throw error;
        }
      }
    } else {
      // ─── Cloud APIs: non-stream fallback ────────────────────
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);

      try {
        const nonStreamBody = { ...body, stream: false };
        const upstream = await fetch(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(nonStreamBody),
          signal: controller.signal,
        });

        clearTimeout(timeout);

        if (!upstream.ok) {
          const text = await upstream.text();
          res.status(upstream.status).json({ error: `Upstream error ${upstream.status}`, details: text });
          return;
        }

        const data = await upstream.json();
        const content = data.choices?.[0]?.message?.content || '';

        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason: null }] })}\n\n`);
        res.write(`data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: data.usage || null })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      } catch (error: any) {
        clearTimeout(timeout);
        if (error.name === 'AbortError') {
          res.write(`data: ${JSON.stringify({ error: 'Request timed out' })}\n\n`);
          res.write('data: [DONE]\n\n');
          res.end();
        } else {
          throw error;
        }
      }
    }
  } else {
    const upstream = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!upstream.ok) {
      const text = await upstream.text();
      res.status(upstream.status).json({
        error: `Upstream API error ${upstream.status}`,
        details: text,
      });
      return;
    }

    const data = await upstream.json();
    res.json(data);
  }
}

export default router;
