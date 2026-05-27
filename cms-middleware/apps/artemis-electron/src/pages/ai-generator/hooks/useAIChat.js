// src/pages/ai-generator/hooks/useAIChat.js
import { useCallback, useState } from 'react';
import { generateComponent } from '../utils/api';
import { useChatSessions } from './useChatSessions';

export function useAIChat() {
  const {
    sessions,
    activeSession,
    activeSessionId,
    deployToken,        // 🔑 از سرور میاد
    serverSessionId,    // 🔑 از سرور میاد
    newSession,
    loadSession,
    deleteSession,
    updateActiveSessionMessages,
  } = useChatSessions();

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messages = activeSession?.messages || [];

  const sendMessage = useCallback(async (content, type = 'text', modelConfig) => {
    const userMsg = { id: Date.now(), content, isUser: true, type };
    const updatedMessages = [...messages, userMsg];
    updateActiveSessionMessages(updatedMessages);
    setInput('');
    setIsTyping(true);

    // Add thinking indicator
    const thinkingId = `thinking-${Date.now()}`;
    updateActiveSessionMessages([
      ...updatedMessages,
      { id: thinkingId, type: 'thinking', isUser: false },
    ]);

    // Convert our internal message format to OpenAI-compatible history
    const history = messages
      .filter(m => m.type !== 'thinking')
      .map(m => ({
        role: m.isUser ? 'user' : 'assistant',
        content: m.content,
      }));

    try {
      const prompt = type === 'image'
        ? 'Generate a React component from this drawing.'
        : content;

      const response = await generateComponent({
        prompt,
        imageDataUrl: type === 'image' ? content : null,
        modelConfig,
        history,
      });

      // Remove thinking indicator and add assistant response
      const finalMessages = [
        ...updatedMessages,
        {
          id: Date.now(),
          content: response.message,
          reasoning: response.reasoning,
          model: modelConfig?.name || modelConfig?.id || 'AI',
          usage: response.usage,
          isUser: false,
          type: 'text',
        },
      ];
      updateActiveSessionMessages(finalMessages);
      setIsTyping(false);

      return response; // includes { code, message, files, history, ... }
    } catch (error) {
      updateActiveSessionMessages([
        ...updatedMessages,
        {
          id: Date.now(),
          content: `❌ Error: ${error.message}`,
          isUser: false,
          type: 'text',
        },
      ]);
      setIsTyping(false);
      return null;
    }
  }, [messages, updateActiveSessionMessages]);

  const clearHistory = useCallback(() => {
    newSession();
  }, [newSession]);

  return {
    sessions,
    activeSessionId,
    deployToken,        // 🔑 برای دیپلوی نیازه
    serverSessionId,    // 🔑 شناسهٔ نشست روی سرور
    messages,
    input,
    setInput,
    sendMessage,
    isTyping,
    newSession,
    loadSession,
    deleteSession,
    clearHistory,
  };
}