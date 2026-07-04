// src/pages/ai-generator/utils/api.js

import { SYSTEM_PROMPT } from './prompt.js';

// ═══════════════════════════════════════════════════════════════
// Artemis API base URL – point directly to the Artemis backend
// ═══════════════════════════════════════════════════════════════
const ARTEMIS_API = import.meta.env.VITE_API_URL || '';

/**
 * Generate a component (or multiple files) from a prompt or image.
 * … (unchanged, uses mock server on localhost:4000 or live endpoint)
 */
export async function generateComponent({ prompt, imageDataUrl, modelConfig, history = [], onProgress }) {
  // … (exactly as you have it now, no changes needed)
  const { id: modelId, endpoint, apiKey } = modelConfig;

  // ─── Mock Mode (SSE streaming) ──────────────────────────
  if (modelId === 'mock') {
    const response = await fetch('http://localhost:4000/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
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

  // ─── Live Mode (AvalAI / OpenAI) ─────────────────────────
  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'API Key is required. Please open the BYOM modal (+), enter your AvalAI API Key, and save the model.'
    );
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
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

  const response = await fetch(`${endpoint}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelId,
      messages,
      max_tokens: 2000,
      temperature: 0.9,
      stream: false,
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(error.error?.message || error.message || 'API request failed');
  }

  const data = await response.json();
  const rawContent = data.choices[0].message.content || '';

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

  return {
    code: code || undefined,
    message: cleanMessage || undefined,
    reasoning: reasoning || undefined,
    history: updatedHistory,
    usage: data.usage || null,
  };
}

// ═══════════════════════════════════════════════════════════════
// All session / deploy helpers now use the absolute ARTEMIS_API URL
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