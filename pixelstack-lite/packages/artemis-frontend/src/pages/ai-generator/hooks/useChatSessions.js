// src/pages/ai-generator/hooks/useChatSessions.js
import { useState, useCallback, useEffect } from 'react';
import { createSession } from '../utils/api';

const STORAGE_KEY = 'artemis_chat_sessions';
const ACTIVE_ID_KEY = 'artemis_active_session_id';

const createWelcomeMessage = () => ({
  id: Date.now(),
  content: 'Hi! Describe the React component you need, or draw it on the canvas.',
  isUser: false,
  type: 'text',
});

const createDefaultSession = () => ({
  id: Date.now().toString(),
  title: 'New Conversation',
  messages: [createWelcomeMessage()],
  files: [],                 // 👈 فایل‌های تولیدشده
  generatedCode: '',         // 👈 کد خام نمایشی
  createdAt: new Date().toISOString(),
  deployToken: null,
  serverSessionId: null,
});

export function useChatSessions() {
  const [sessions, setSessions] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    const defaultSession = createDefaultSession();
    return [defaultSession];
  });

  const [activeSessionId, setActiveSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_ID_KEY);
      if (saved && sessions.some(s => s.id === saved)) return saved;
    } catch {}
    return sessions[0]?.id || null;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem(ACTIVE_ID_KEY, activeSessionId);
    }
  }, [activeSessionId]);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const deployToken = activeSession?.deployToken || null;
  const serverSessionId = activeSession?.serverSessionId || null;

  // ──── به‌روزرسانی‌های نشست فعال ────

  const updateActiveSession = useCallback((updater) => {
    setSessions(prev =>
      prev.map(s => (s.id === activeSessionId ? updater(s) : s))
    );
  }, [activeSessionId]);

  const updateActiveSessionMessages = useCallback((messagesOrUpdater) => {
    updateActiveSession(s => ({
      ...s,
      messages: typeof messagesOrUpdater === 'function'
        ? messagesOrUpdater(s.messages)
        : messagesOrUpdater,
      title: generateTitle(
        typeof messagesOrUpdater === 'function'
          ? messagesOrUpdater(s.messages)
          : messagesOrUpdater
      ),
    }));
  }, [updateActiveSession]);

  const updateActiveSessionFiles = useCallback((filesOrUpdater) => {
    updateActiveSession(s => ({
      ...s,
      files: typeof filesOrUpdater === 'function'
        ? filesOrUpdater(s.files)
        : filesOrUpdater,
    }));
  }, [updateActiveSession]);

  const updateActiveSessionCode = useCallback((codeOrUpdater) => {
    updateActiveSession(s => ({
      ...s,
      generatedCode: typeof codeOrUpdater === 'function'
        ? codeOrUpdater(s.generatedCode)
        : codeOrUpdater,
    }));
  }, [updateActiveSession]);

  // ──── عملیات نشست‌ها ────

  const newSession = useCallback(async () => {
    const newS = createDefaultSession();
    try {
      const { session } = await createSession();
      newS.serverSessionId = session.id;
      newS.deployToken = session.deployToken;
    } catch (err) {
      console.warn('Failed to create server session – deploy will not be available', err);
    }
    setSessions(prev => [newS, ...prev]);
    setActiveSessionId(newS.id);
  }, []);

  const loadSession = useCallback((sessionId) => {
    setActiveSessionId(sessionId);
  }, []);

  const deleteSession = useCallback((sessionId) => {
    setSessions(prev => {
      const updated = prev.filter(s => s.id !== sessionId);
      if (activeSessionId === sessionId && updated.length > 0) {
        setActiveSessionId(updated[0].id);
      } else if (updated.length === 0) {
        const newS = createDefaultSession();
        setActiveSessionId(newS.id);
        return [newS];
      }
      return updated;
    });
  }, [activeSessionId]);

  return {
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
  };
}

function generateTitle(messages) {
  if (!Array.isArray(messages)) return 'New Conversation';
  const firstUser = messages.find(m => m.isUser);
  if (firstUser && firstUser.content) {
    const text = firstUser.content.trim();
    return text.length > 40 ? text.substring(0, 40) + '...' : text;
  }
  return 'New Conversation';
}