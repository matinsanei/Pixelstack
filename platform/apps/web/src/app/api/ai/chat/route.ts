import { NextResponse } from 'next/server';

const MODEL_MAP: Record<string, string> = {
  'gemini-2-5-pro': 'gemini-3-flash-preview',
  'gpt-4o': 'gemini-3-flash-preview',
  'claude-3-7-sonnet': 'gemini-3-flash-preview',
  'deepseek-r1': 'gemini-3.5-flash-lite',
  'llama-3-3-70b': 'gemini-3.5-flash-lite',
  'gpt-4o-mini': 'gemini-3.5-flash-lite',
};

export async function POST(req: Request) {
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
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const messages = body.messages || [];
  if (messages.length === 0) {
    return NextResponse.json({ error: 'messages array is required' }, { status: 400 });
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
      const errText = await upstream.text().catch(() => '');
      return NextResponse.json(
        { error: `Gemini API error (${upstream.status})`, details: errText },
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
