// src/pages/ai-generator/utils/api.js

export async function generateComponent({ prompt, imageDataUrl, modelConfig, history = [] }) {
  const { id: modelId, endpoint, apiKey } = modelConfig;

  if (!apiKey || apiKey.trim() === '') {
    throw new Error(
      'API Key is required. Please open the BYOM modal (+), enter your AvalAI API Key, and save the model.'
    );
  }

  // -------------------------------------------------------------------
  // SYSTEM PROMPT – Enterprise Artemis Component Generator
  // -------------------------------------------------------------------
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

  // Build messages array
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

  // API call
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

  // Separate reasoning (before `</think>`) if any
  let reasoning = '';
  let finalContent = rawContent;
  const thinkEndTag = '</think>';
  const thinkEndIndex = rawContent.indexOf(thinkEndTag);
  if (thinkEndIndex !== -1) {
    reasoning = rawContent.substring(0, thinkEndIndex).trim();
    finalContent = rawContent.substring(thinkEndIndex + thinkEndTag.length).trim();
  }

  // Extract code from fenced block
  const codeMatch = finalContent.match(/```(?:jsx|javascript|js|tsx)?\n?([\s\S]*?)```/);
  const code = codeMatch ? codeMatch[1].trim() : null;

  // Remove the code block from the message so the assistant's text is clean
  const cleanMessage = codeMatch
    ? finalContent.replace(codeMatch[0], '').trim()
    : finalContent;

  // Append to conversation history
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
  // TODO: Integrate with actual Artemis install endpoint
  return { success: true, pluginId: 'generated-123' };
}