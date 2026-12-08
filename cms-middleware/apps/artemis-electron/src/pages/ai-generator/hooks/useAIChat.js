// src/pages/ai-generator/hooks/useAIChat.js
import { useCallback, useState, useRef, useEffect } from 'react';
import { generateComponent } from '../utils/api';
import { useChatSessions } from './useChatSessions';

const WELCOME_MESSAGE_PREFIX = 'Hi! Describe the React component you need';

function isApiConversationMessage(message) {
  if (!message || message.type === 'thinking' || !message.content) return false;
  if (!message.isUser && String(message.content).startsWith(WELCOME_MESSAGE_PREFIX)) return false;
  return true;
}

function toApiHistory(sourceMessages) {
  return sourceMessages
    .filter(isApiConversationMessage)
    .map(m => ({
      role: m.isUser ? 'user' : 'assistant',
      content: m.type === 'image' ? '[Image attached]' : m.content,
    }));
}

function toApiUserMessage(content, type) {
  return {
    role: 'user',
    content: type === 'image'
      ? [
          { type: 'text', text: 'Generate a React component from this drawing.' },
          { type: 'image_url', image_url: { url: content } },
        ]
      : content,
  };
}

export function useAIChat() {
  const {
    sessions,
    activeSession,
    activeSessionId,
    deployToken,
    serverSessionId,
    newSession,
    loadSession,
    deleteSession,
    updateActiveSessionMessages,
    updateActiveSessionFiles,
    updateActiveSessionCode,
  } = useChatSessions();

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const abortControllerRef = useRef(null);

  const messages = activeSession?.messages || [];

  /**
   * Extract code from markdown fenced blocks as content streams in.
   * Progressive rendering only — structured ```artemis-files blocks are
   * skipped here (raw JSON must never flash in the preview); the final
   * file set comes from extractFilesFromContent() at stream end.
   */
  const extractStreamingCode = (content) => {
    const m = content.match(/```(\S*)\n?/);
    if (!m) return '';
    const lang = (m[1] || '').toLowerCase();
    if (lang === 'artemis-files' || lang === 'json') return '';
    const afterStart = content.slice((m.index || 0) + m[0].length);
    const endIndex = afterStart.indexOf('```');
    return endIndex === -1 ? afterStart : afterStart.slice(0, endIndex);
  };

  /**
   * SSE stream reader that handles both:
   * - OpenAI‑compatible `choices[0].delta.content` (real API)
   * - Mock server custom events (file_start, file_delta, file_end, complete)
   */
  const streamChatCompletion = async (
    endpoint,
    body,
    assistantMsgId,
    onUpdate,
    streamCallbacks = {},
    apiKey,
    modelConfig,
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // All chat goes through the server-side gateway (keys never touch the browser).
    const { resolveProviderKind, currentProjectId, loadSystemPrompt } = await import('../utils/api');
    const ARTEMIS_API = import.meta.env.VITE_API_URL || '';
    const provider = resolveProviderKind(modelConfig);

    // The plugin contract travels with EVERY live request — without it the
    // model answers with a single loose function instead of the artemis-files
    // package (Component.tsx + plugin.json + package.json).
    const sysPrompt = loadSystemPrompt();
    const messagesWithSystem = sysPrompt
      ? [{ role: 'system', content: sysPrompt }, ...body.messages]
      : body.messages;

    const response = await fetch(`${ARTEMIS_API}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({
        projectId: currentProjectId(),
        provider,
        model: body.model,
        baseUrl: provider === 'openai' ? endpoint : undefined,
        messages: messagesWithSystem,
        params: {
          temperature: body.temperature,
          maxTokens: body.max_tokens,
          topP: body.top_p,
          frequencyPenalty: body.frequency_penalty,
          presencePenalty: body.presence_penalty,
        },
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `${response.status}: ${response.statusText}`;
      try {
        const errData = await response.json();
        detail = errData.error || detail;
      } catch {}
      throw new Error(detail);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    let finalFiles = [];
    let finalMessage = '';
    let rawAssistantContent = '';
    let streamedCodeContent = '';
    let streamedCodeStarted = false;

    // Short‑hand for sandbox callbacks
    const { onFileStart, onFileDelta, onFileEnd } = streamCallbacks;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;

          try {
            const event = JSON.parse(jsonStr);
            let delta = '';

            // ── Gateway SSE shape ({ delta }) + OpenAI fallback ──
            const openAiDelta = event.delta || event.choices?.[0]?.delta?.content || '';
            if (openAiDelta) {
              rawAssistantContent += openAiDelta;

              const nextCodeContent = extractStreamingCode(rawAssistantContent);
              if (nextCodeContent && !streamedCodeStarted) {
                streamedCodeStarted = true;
                onFileStart && onFileStart('Component.tsx');
              }
              if (streamedCodeStarted && nextCodeContent.length > streamedCodeContent.length) {
                onFileDelta && onFileDelta('Component.tsx', nextCodeContent.slice(streamedCodeContent.length));
                streamedCodeContent = nextCodeContent;
              }

              onUpdate(assistantMsgId, (prev) => prev + openAiDelta);
              continue;
            }

            // ── Gateway terminal events ──
            if (event.done === true) {
              continue;
            }
            if (event.error) {
              throw new Error(event.error);
            }

            // ── Mock server events ──
            if (event.type === 'status') {
              delta = event.message + '\n';
            } else if (event.type === 'file_start') {
              delta = `Creating ${event.path}...\n`;
              onFileStart && onFileStart(event.path);
            } else if (event.type === 'file_delta') {
              onFileDelta && onFileDelta(event.path, event.content);
            } else if (event.type === 'file_end') {
              delta = `Completed ${event.path}\n`;
              onFileEnd && onFileEnd(event.path);
            } else if (event.type === 'complete') {
              finalFiles = event.files || [];
              finalMessage = event.message || '';
              delta = finalMessage + '\n';
            }

            if (delta) {
              onUpdate(assistantMsgId, (prev) => prev + delta);
            }
          } catch (_) {
            // ignore malformed events
          }
        }
      }
    } finally {
      // Definitive file set: structured parse of the FULL response wins over
      // the progressive fence-accumulator (which is only for live rendering).
      try {
        const { extractFilesFromContent } = await import('../utils/api');
        const structured = extractFilesFromContent(rawAssistantContent);
        if (structured.files.length > 0) {
          finalFiles = structured.files;
          if (structured.message) finalMessage = structured.message;
        }
      } catch {}
      // Legacy fallback: fence-accumulated single file
      if (finalFiles.length === 0 && streamedCodeContent) {
        if (streamedCodeStarted) onFileEnd && onFileEnd('Component.tsx');
        finalFiles = [
          { name: 'Component.tsx', path: 'Component.tsx', content: streamedCodeContent },
        ];
      } else if (streamedCodeStarted) {
        onFileEnd && onFileEnd('Component.tsx');
      }
      reader.releaseLock();
    }

    return { files: finalFiles, message: finalMessage || rawAssistantContent };
  };

  /**
   * Main send function.
   * - For `modelConfig.id === 'mock'` we use the non‑streaming `generateComponent` (api.js)
   *   which already handles mock‑server file collection perfectly.
   * - For any other model we use the streaming `streamChatCompletion` that talks to a real
   *   OpenAI‑compatible endpoint AND also understands mock‑server custom events.
   */
  const sendMessage = useCallback(
    async (content, type = 'text', modelConfig, streamCallbacks = {}) => {
      const userMsg = { id: Date.now(), content, isUser: true, type };
      const updatedMessages = [...messages, userMsg];
      updateActiveSessionMessages(updatedMessages);
      setInput('');
      setIsTyping(true);

      const assistantId = Date.now() + 1;
      const assistantMsg = {
        id: assistantId,
        content: '',
        isUser: false,
        type: 'text',
        isStreaming: true,
        model: modelConfig?.name || modelConfig?.id || 'AI',
      };
      updateActiveSessionMessages([...updatedMessages, assistantMsg]);

      try {
        let files = [];
        let message = '';

        if (modelConfig?.id === 'mock') {
          // ── Mock path: use the battle‑tested generateComponent ──
          const response = await generateComponent({
            prompt: content,
            imageDataUrl: type === 'image' ? content : null,
            modelConfig,
            history: toApiHistory(messages),
          });
          files = response.files || [];
          message = response.message || '';
          updateActiveSessionMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: message, isStreaming: false } : m,
            ),
          );
        } else {
          // ── Live API path (streaming) ──
          const endpoint = modelConfig?.endpoint || 'http://localhost:4000';

          const result = await streamChatCompletion(
            endpoint,
            {
            messages: [...toApiHistory(messages), toApiUserMessage(content, type)],
            model: modelConfig?.model || modelConfig?.id,
            },
            assistantId,
            (msgId, updateFn) => {
              updateActiveSessionMessages((prev) =>
                prev.map((m) =>
                  m.id === msgId ? { ...m, content: updateFn(m.content) } : m,
                ),
              );
            },
            streamCallbacks,
            modelConfig,
          );

          files = result.files;
          message = result.message;

          updateActiveSessionMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, isStreaming: false } : m,
            ),
          );
        }

        setIsTyping(false);
        return { files, message, code: files?.[0]?.content || null };
      } catch (error) {
        updateActiveSessionMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: `Error: ${error.message}`, isStreaming: false }
              : m,
          ),
        );
        setIsTyping(false);
        return null;
      }
    },
    [messages, updateActiveSessionMessages],
  );

  const clearHistory = useCallback(() => {
    newSession();
  }, [newSession]);

  // Abort any in‑flight request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    sessions,
    activeSession,
    activeSessionId,
    deployToken,
    serverSessionId,
    messages,
    input,
    setInput,
    sendMessage,
    isTyping,
    updateActiveSessionFiles,
    updateActiveSessionCode,
    newSession,
    loadSession,
    deleteSession,
    clearHistory,
  };
}