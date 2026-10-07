// src/pages/ai-generator/utils/api.js

const ARTEMIS_API = import.meta.env.VITE_API_URL || '';

function loadAdvancedSettings() {
  try {
    const saved = localStorage.getItem('artemis_advanced_settings');
    if (saved) return JSON.parse(saved);
  } catch {}
  return { temperature: 0.7, maxTokens: 4096, topP: 1.0, frequencyPenalty: 0, presencePenalty: 0 };
}

function loadSystemPrompt() {
  try {
    return localStorage.getItem('artemis_system_prompt') || '';
  } catch {
    return '';
  }
}

function extractStreamingCode(content) {
  const start = content.match(/```(?:jsx|tsx|js|javascript|typescript|css|html)?\n?/i);
  if (!start) return '';
  const afterStart = content.slice((start.index || 0) + start[0].length);
  const endIndex = afterStart.indexOf('```');
  return endIndex === -1 ? afterStart : afterStart.slice(0, endIndex);
}

/**
 * Structured file extraction (JSON-first, legacy fallback).
 *
 * Contract (see DEFAULT_SYSTEM_PROMPT): the model returns ONE fenced block:
 *
 *   ```artemis-files
 *   {"message":"...","files":[{"path":"Component.tsx","content":"..."}]}
 *   ```
 *
 * No tag-guessing: JSON.parse either succeeds or we fall through to the
 * legacy shapes (```json with files array → old ```tsx + plugin.json: text).
 */
function normalizeParsedFiles(arr, message = '') {
  const files = (arr || [])
    .filter((f) => f && typeof f.content === 'string')
    .map((f) => {
      const p = f.path || f.name || 'Component.tsx';
      return { name: f.name || p.split('/').pop(), path: p, content: f.content };
    });
  if (files.length === 0) return null;
  return { files, message: typeof message === 'string' ? message : '' };
}

function tryParseFilesJson(text) {
  try {
    const obj = JSON.parse((text || '').trim());
    const arr = Array.isArray(obj) ? obj : obj.files;
    if (!Array.isArray(arr)) return null;
    return normalizeParsedFiles(arr, Array.isArray(obj) ? '' : obj.message);
  } catch {
    return null;
  }
}

export function extractFilesFromContent(rawContent) {
  const content = rawContent || '';

  // 1. The contract: ```artemis-files fenced JSON
  const fenced = content.match(/```artemis-files\s*\n([\s\S]*?)\n```/);
  if (fenced) {
    const parsed = tryParseFilesJson(fenced[1]);
    if (parsed) return { ...parsed, format: 'artemis-files' };
  }

  // 2. Generic ```json fence holding a files array
  for (const m of content.matchAll(/```json\s*\n([\s\S]*?)\n```/g)) {
    const parsed = tryParseFilesJson(m[1]);
    if (parsed) return { ...parsed, format: 'json' };
  }

  // 3. Legacy shapes (old prompt): single tsx fence + plugin.json:/package.json: text
  const files = [];
  const codeContent = extractStreamingCode(content);
  if (codeContent) {
    files.push({ name: 'Component.tsx', path: 'Component.tsx', content: codeContent });
  }

  const pluginJsonMatch = content.match(/plugin\.json[:\s]*(\{[\s\S]*?\n\})/i);
  if (pluginJsonMatch) {
    try {
      const parsed = JSON.parse(pluginJsonMatch[1]);
      files.push({ name: 'plugin.json', path: 'plugin.json', content: JSON.stringify(parsed, null, 2) });
    } catch {}
  }

  const packageJsonMatch = content.match(/package\.json[:\s]*(\{[\s\S]*?\n\})/i);
  if (packageJsonMatch) {
    try {
      const parsed = JSON.parse(packageJsonMatch[1]);
      files.push({ name: 'package.json', path: 'package.json', content: JSON.stringify(parsed, null, 2) });
    } catch {}
  }

  return { files, message: '', format: files.length ? 'legacy' : 'none' };
}

function extractAllFiles(content) {
  return extractFilesFromContent(content).files;
}

function detectProvider(endpoint) {
  const url = (endpoint || '').toLowerCase();
  if (url.includes('generativelanguage.googleapis.com')) return 'google';
  if (url.includes('api.anthropic.com')) return 'anthropic';
  return 'openai';
}

/**
 * Resolve the gateway provider kind for a model config.
 * Anything that is not Anthropic/Google goes through the
 * OpenAI-compatible path (OpenAI, DeepSeek, Ollama, vLLM, custom…).
 */
export function resolveProviderKind(modelConfig = {}) {
  return detectProvider(modelConfig.endpoint || '');
}

export function currentProjectId() {
  try {
    return localStorage.getItem('currentProjectId') || 'default-project';
  } catch {
    return 'default-project';
  }
}

function isLocalEndpoint(endpoint) {
  return endpoint.includes('localhost') || endpoint.includes('127.0.0.1');
}

const PROXY_ENDPOINT = '/api/ai/proxy/chat';

function buildGoogleUrl(endpoint, modelId) {
  const base = endpoint.replace(/\/+$/, '');
  return `${base}/models/${modelId}:generateContent`;
}

function buildGoogleBody(body) {
  const contents = [];
  const systemMsg = (body.messages || []).find(m => m.role === 'system');
  const otherMsgs = (body.messages || []).filter(m => m.role !== 'system');

  for (const msg of otherMsgs) {
    let text = '';
    if (typeof msg.content === 'string') {
      text = msg.content;
    } else if (Array.isArray(msg.content)) {
      text = msg.content.map(p => p.text || '').join('');
    }
    if (text) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      });
    }
  }

  const geminiBody = { contents };
  if (systemMsg) {
    geminiBody.systemInstruction = {
      parts: [{ text: typeof systemMsg.content === 'string' ? systemMsg.content : '' }],
    };
  }

  const genConfig = {};
  if (body.temperature !== undefined) genConfig.temperature = body.temperature;
  if (body.max_tokens !== undefined) genConfig.maxOutputTokens = body.max_tokens;
  if (body.top_p !== undefined) genConfig.topP = body.top_p;
  if (body.frequency_penalty !== undefined) genConfig.frequencyPenalty = body.frequency_penalty;
  if (body.presence_penalty !== undefined) genConfig.presencePenalty = body.presence_penalty;
  if (Object.keys(genConfig).length > 0) geminiBody.generationConfig = genConfig;

  return geminiBody;
}

function parseGoogleResponse(data) {
  const candidate = (data.candidates || [])[0];
  const parts = candidate?.content?.parts || [];
  const text = parts.filter(p => p.text).map(p => p.text).join('');
  const usage = data.usageMetadata || {};
  return {
    choices: [{
      message: { role: 'assistant', content: text },
      finish_reason: candidate?.finishReason === 'STOP' ? 'stop' : 'length',
    }],
    usage: {
      prompt_tokens: usage.promptTokenCount || 0,
      completion_tokens: usage.candidatesTokenCount || 0,
      total_tokens: usage.totalTokenCount || 0,
    },
  };
}

export async function generateComponent({ prompt, imageDataUrl, modelConfig, history = [], onProgress }) {
  const { id: modelId, endpoint, apiKey } = modelConfig;

  // ─── Mock Mode (SSE streaming via proxy — mixed content blocks direct localhost) ─
  if (modelId === 'mock') {
    const proxyBody = {
      endpoint: 'http://localhost:4000',
      apiKey: '',
      body: { messages: [{ role: 'user', content: prompt }], stream: true },
    };

    const response = await fetch(PROXY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proxyBody),
    });

    if (!response.ok) throw new Error('Mock server error');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalFiles = [];
    let statusMessage = '';
    let currentFileContent = '';
    let currentFilePath = '';
    const fileContents = {};

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (!data) continue;

          try {
            const event = JSON.parse(data);
            if (onProgress) onProgress(event);

            switch (event.type) {
              case 'file_start':
                currentFilePath = event.path;
                currentFileContent = '';
                statusMessage = event.message;
                break;
              case 'file_delta':
                currentFileContent += event.content;
                break;
              case 'file_end':
                fileContents[currentFilePath] = currentFileContent;
                statusMessage = event.message;
                break;
              case 'complete':
                finalFiles = event.files.map(f => ({
                  name: f.name,
                  path: f.path,
                  content: fileContents[f.path] || f.content,
                }));
                statusMessage = event.message;
                break;
              default:
                statusMessage = event.message || statusMessage;
                break;
            }
          } catch (e) { /* ignore malformed JSON */ }
        }
      }
    }

    return {
      message: statusMessage || 'Generation complete',
      code: finalFiles.length > 0 ? finalFiles[0].content : '',
      files: finalFiles,
      reasoning: null,
      history: [
        ...history,
        { role: 'user', content: prompt },
        { role: 'assistant', content: JSON.stringify(finalFiles) },
      ],
      usage: null,
    };
  }

  // ─── Live Mode (via server-side gateway — keys never touch the browser) ───
  const sysPrompt = loadSystemPrompt();
  const advSettings = loadAdvancedSettings();

  const messages = [
    ...(sysPrompt ? [{ role: 'system', content: sysPrompt }] : []),
    ...history,
  ];

  if (imageDataUrl) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: prompt || 'Generate a React component from this drawing.' },
        { type: 'image_url', image_url: { url: imageDataUrl } },
      ],
    });
  } else {
    messages.push({ role: 'user', content: prompt });
  }

  const provider = detectProvider(endpoint);

  let response;
  try {
    response = await fetch(`${ARTEMIS_API}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: currentProjectId(),
        provider,
        model: modelId,
        baseUrl: provider === 'openai' ? endpoint : undefined,
        messages,
        params: {
          temperature: advSettings.temperature,
          maxTokens: advSettings.maxTokens,
          topP: advSettings.topP,
          frequencyPenalty: advSettings.frequencyPenalty,
          presencePenalty: advSettings.presencePenalty,
        },
        stream: false,
      }),
    });
  } catch (err) {
    throw new Error(`Cannot reach the AI gateway at ${ARTEMIS_API}. Is artemis-api running?`);
  }

  if (!response.ok) {
    let errorMsg = `AI request failed (${response.status})`;
    try {
      const errData = await response.json();
      errorMsg = errData.error || JSON.stringify(errData);
    } catch {}
    throw new Error(errorMsg);
  }

  const data = await response.json();
  const rawContent = data.content || '';

  let reasoning = '';
  let finalContent = rawContent;
  const thinkEndTag = '</think>';
  const thinkEndIndex = rawContent.indexOf(thinkEndTag);
  if (thinkEndIndex !== -1) {
    reasoning = rawContent.substring(0, thinkEndIndex).trim();
    finalContent = rawContent.substring(thinkEndIndex + thinkEndTag.length).trim();
  }

  const codeMatch = finalContent.match(/```(?:jsx|javascript|js|tsx)?\n?([\s\S]*?)```/);
  const code = codeMatch ? codeMatch[1].trim() : null;

  const cleanMessage = codeMatch
    ? finalContent.replace(codeMatch[0], '').trim()
    : finalContent;

  const updatedHistory = [
    ...history,
    { role: 'user', content: prompt },
    { role: 'assistant', content: rawContent },
  ];

  const structured = extractFilesFromContent(rawContent);
  const allFiles = structured.files;

  return {
    code: code || undefined,
    files: allFiles.length > 0 ? allFiles : undefined,
    message: structured.message || cleanMessage || undefined,
    reasoning: reasoning || undefined,
    history: updatedHistory,
    usage: data.usage || null,
  };
}

// ═══════════════════════════════════════════════════════════════
// Session / deploy helpers
// ═══════════════════════════════════════════════════════════════

export async function createSession() {
  const response = await fetch(`${ARTEMIS_API}/api/ai/sessions`, { method: 'POST' });
  if (!response.ok) throw new Error('Failed to create session');
  return response.json();
}

export async function writeFile(sessionId, filePath, content) {
  const response = await fetch(`${ARTEMIS_API}/api/ai/sessions/${sessionId}/files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: filePath, content }),
  });
  if (!response.ok) throw new Error('Failed to write file');
  return response.json();
}

export async function listFiles(sessionId) {
  const response = await fetch(`${ARTEMIS_API}/api/ai/sessions/${sessionId}/files`);
  if (!response.ok) throw new Error('Failed to list files');
  return response.json();
}

export async function deploySession(sessionId, deployToken, displayName) {
  const response = await fetch(`${ARTEMIS_API}/api/ai/sessions/${sessionId}/deploy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ deployToken, displayName }),
  });
  if (!response.ok) throw new Error('Deploy failed');
  return response.json();
}
