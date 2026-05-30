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
   */
  const extractStreamingCode = (content) => {
    const start = content.match(/```(?:jsx|tsx|js|javascript|typescript|css|html)?\n?/i);
    if (!start) return '';
    const afterStart = content.slice((start.index || 0) + start[0].length);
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
  ) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const response = await fetch(`${endpoint}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({ ...body, stream: true }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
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

            // ── OpenAI / AvalAI streaming delta ──
            const openAiDelta = event.choices?.[0]?.delta?.content || '';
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

            // ── Mock server events ──
            if (event.type === 'status') {
              delta = event.message + '\n';
            } else if (event.type === 'file_start') {
              delta = `📄 Creating ${event.path}...\n`;
              onFileStart && onFileStart(event.path);
            } else if (event.type === 'file_delta') {
              onFileDelta && onFileDelta(event.path, event.content);
            } else if (event.type === 'file_end') {
              delta = `✅ Completed ${event.path}\n`;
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
      // Ensure any open file is finalized
      if (streamedCodeStarted) {
        onFileEnd && onFileEnd('Component.tsx');
        if (finalFiles.length === 0 && streamedCodeContent) {
          finalFiles = [
            { name: 'Component.tsx', path: 'Component.tsx', content: streamedCodeContent },
          ];
        }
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
              model: modelConfig?.id,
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
            modelConfig?.apiKey,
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
              ? { ...m, content: `❌ Error: ${error.message}`, isStreaming: false }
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