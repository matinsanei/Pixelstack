// src/pages/ai-generator/hooks/useChatSessions.js
import { useState, useCallback, useEffect } from 'react';
import { createSession } from '../utils/api';

const STORAGE_KEY = 'artemis_chat_sessions';
const ACTIVE_ID_KEY = 'artemis_active_session_id';

// یک نشست نمونه برای شروع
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
  createdAt: new Date().toISOString(),
  deployToken: null,        // 🔑 برای Deploy Key
  serverSessionId: null,    // 🔑 برای ارتباط با سرور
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

  // ذخیره‌سازی خودکار نشست‌ها
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem(ACTIVE_ID_KEY, activeSessionId);
    }
  }, [activeSessionId]);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];

  // 🔑 دریافت deployToken و serverSessionId از نشست جاری
  const deployToken = activeSession?.deployToken || null;
  const serverSessionId = activeSession?.serverSessionId || null;

  // به‌روزرسانی پیام‌های نشست جاری
  const updateActiveSessionMessages = useCallback((newMessages) => {
    setSessions(prev =>
      prev.map(s =>
        s.id === activeSessionId ? { ...s, messages: newMessages, title: generateTitle(newMessages) } : s
      )
    );
  }, [activeSessionId]);

  // 🔑 ایجاد نشست جدید + دریافت deployToken از سرور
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

  // بارگذاری یک نشست
  const loadSession = useCallback((sessionId) => {
    setActiveSessionId(sessionId);
  }, []);

  // حذف یک نشست (اختیاری)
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
    deployToken,             // 🔑
    serverSessionId,         // 🔑
    newSession,
    loadSession,
    deleteSession,
    updateActiveSessionMessages,
  };
}

// عنوان را از اولین پیام کاربر می‌گیرد
function generateTitle(messages) {
  const firstUser = messages.find(m => m.isUser);
  if (firstUser && firstUser.content) {
    const text = firstUser.content.trim();
    return text.length > 40 ? text.substring(0, 40) + '...' : text;
  }
  return 'New Conversation';
}