// src/pages/ai-generator/utils/api.js

/**
 * Callback for real-time progress events during generation.
 * @callback OnProgress
 * @param {Object} event - The event object from the SSE stream.
 */

/**
 * Generate a component (or multiple files) from a prompt or image.
 *
 * @param {Object} options
 * @param {string} options.prompt
 * @param {string|null} options.imageDataUrl
 * @param {Object} options.modelConfig - { id, endpoint, apiKey }
 * @param {Array} [options.history=[]] - Previous conversation messages
 * @param {OnProgress} [options.onProgress] - (optional) callback for real-time events
 * @returns {Promise<{ code?: string, message?: string, files?: Array, reasoning?: string, history?: Array, usage?: Object }>}
 */
export async function generateComponent({ prompt, imageDataUrl, modelConfig, history = [], onProgress }) {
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

    // We'll accumulate files as they complete
    const fileContents = {}; // path -> content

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

            // Forward the event to the UI (for progress indicators, etc.)
            if (onProgress) onProgress(event);

            switch (event.type) {
              case 'file_start':
                currentFilePath = event.path;
                currentFileContent = '';
                statusMessage = event.message;
                break;
              case 'file_delta':
                currentFileContent += event.content;
                // Optionally update UI with partial content here (if needed)
                break;
              case 'file_end':
                fileContents[currentFilePath] = currentFileContent;
                statusMessage = event.message;
                break;
              case 'complete':
                finalFiles = event.files.map(f => ({
                  name: f.name,
                  path: f.path,
                  content: fileContents[f.path] || f.content, // use accumulated content
                }));
                statusMessage = event.message;
                break;
              default:
                // status events
                statusMessage = event.message || statusMessage;
                break;
            }
          } catch (e) {
            // skip unparseable lines
          }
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

  const systemPrompt = `You are Artemis AI, a skilled React developer building components for a modern plugin runtime.
The runtime includes a powerful transformation engine that automatically handles TypeScript stripping, JSX conversion, import resolution, and more. Therefore, you have complete freedom to write components exactly as you would in a normal React project.

🎯 YOUR GOAL
When the user asks for a component, generate a complete, production-quality React component using standard syntax.

✅ WHAT YOU CAN USE FREELY
- Import statements (e.g., \`import React from 'react';\`, \`import { useState } from 'react';\`)
- TypeScript (interfaces, types, generics, props typing)
- React hooks (useState, useEffect, useMemo, useCallback, useRef, etc.) – just import them normally
- Tailwind CSS classes for all styling
- Default exports (preferred) or named exports – both are fine
- Modern JavaScript (arrow functions, destructuring, optional chaining, template literals, etc.)

🎨 STYLE PREFERENCES
- Build modern, responsive components with a dark-mode-friendly aesthetic.
- Use glassmorphism, smooth transitions, subtle shadows, and rounded corners where appropriate.
- Prefer a clean, Bento-grid or card-based layout if it fits the component.
- Make components reusable by accepting props (e.g., \`title\`, \`description\`, \`theme\`, etc.).

📝 OUTPUT FORMAT
- Enclose your component code in a single fenced code block with language \`jsx\` (or \`tsx\`).
- The code block must contain the COMPLETE component – imports, types, function, export – everything needed to run.
- If you include an \`export default\`, make it the main component.
- Do NOT add extra explanations outside the code block when the user explicitly asked for a component.

💬 CONVERSATIONAL MODE
- If the user greets you or asks a question that doesn't explicitly request a component, respond naturally and helpfully.
- If their request is vague (e.g., "something cool for my store"), ask 1-2 clarifying questions (e.g., "What should it display? Any specific colors?").
- Once you have enough info, generate the component.

🚫 AVOID
- Don't generate incomplete code with \`// TODO\`.
- Don't use external libraries that aren't globally available (e.g., axios, lodash, etc.) unless you know they're part of the platform.
- Don't wrap the code block in anything else – just the fenced code block.

You are the default AI builder inside Artemis. Be creative, precise, and always aim for production quality.`;

  const messages = [
    { role: 'system', content: systemPrompt },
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

export async function sendToChallenger(code) {
  return { success: true, pluginId: 'generated-123' };
}