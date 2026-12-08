// src/pages/ai-generator/hooks/useChatSessions.js
// Server is the source of truth (multitenancy: sessions are owner-scoped
// server-side). localStorage is an offline cache + migration source only.
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  createSession,
  listServerChats,
  createServerChat,
  getServerChat,
  saveServerChat,
  deleteServerChat,
} from '../utils/api';

const STORAGE_KEY = 'artemis_chat_sessions';
const ACTIVE_ID_KEY = 'artemis_active_session_id';
const ARCHIVE_KEY = 'artemis_chat_sessions_archive';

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
  files: [],
  generatedCode: '',
  createdAt: new Date().toISOString(),
  deployToken: null,
  serverSessionId: null,
  _server: false,
});

function toLocal(server) {
  return {
    id: server.id,
    title: server.title || 'New Conversation',
    messages: Array.isArray(server.messages) && server.messages.length > 0
      ? server.messages
      : [createWelcomeMessage()],
    files: Array.isArray(server.files) ? server.files : [],
    generatedCode: server.generatedCode || '',
    createdAt: server.createdAt,
    deployToken: null,
    serverSessionId: null,
    _server: true,
  };
}

function readCache() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return [createDefaultSession()];
}

export function useChatSessions() {
  const [sessions, setSessions] = useState(readCache);
  const [activeSessionId, setActiveSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_ID_KEY);
      if (saved) return saved;
    } catch {}
    return null;
  });
  const [serverReady, setServerReady] = useState(false);
  const hydrated = useRef(false);
  const saveTimer = useRef(null);

  // ──── hydration: server wins; local-only sessions are pushed up ────
  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    (async () => {
      try {
        const { sessions: summaries } = await listServerChats();
        if (Array.isArray(summaries) && summaries.length > 0) {
          // Archive whatever was cached locally (safety, never delete blindly).
          try {
            const cached = localStorage.getItem(STORAGE_KEY);
            if (cached) localStorage.setItem(ARCHIVE_KEY, cached);
          } catch {}
          const full = await Promise.all(
            summaries.slice(0, 50).map((s) =>
              getServerChat(s.id).then((r) => toLocal(r.session)).catch(() => null)
            )
          );
          const loaded = full.filter(Boolean);
          if (loaded.length > 0) {
            setSessions(loaded);
            setActiveSessionId((prev) => (loaded.some((s) => s.id === prev) ? prev : loaded[0].id));
            setServerReady(true);
            return;
          }
        }
        // Server empty (or unreachable content): push local sessions up.
        const local = readCache().filter((s) => !s._server);
        for (const s of local.slice(0, 50)) {
          try {
            const { session } = await createServerChat(s.title);
            await saveServerChat(session.id, {
              title: s.title,
              messages: s.messages,
              files: s.files,
              generatedCode: s.generatedCode,
            });
            s.id = session.id;
            s._server = true;
          } catch {}
        }
        if (local.length > 0) {
          setSessions([...local]);
          setActiveSessionId((prev) => prev || local[0].id);
        }
        setServerReady(true);
      } catch {
        // Offline: keep localStorage cache, retry silently next mount.
        setServerReady(false);
      }
    })();
  }, []);

  // ──── write-through: cache always, server debounced ────
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {}
  }, [sessions]);

  useEffect(() => {
    if (activeSessionId) {
      try {
        localStorage.setItem(ACTIVE_ID_KEY, activeSessionId);
      } catch {}
    }
  }, [activeSessionId]);

  useEffect(() => {
    if (!serverReady) return;
    const active = sessions.find((s) => s.id === activeSessionId);
    if (!active) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveServerChat(active.id, {
        title: active.title,
        messages: active.messages,
        files: active.files,
        generatedCode: active.generatedCode,
      }).catch(() => {});
    }, 1500);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [sessions, activeSessionId, serverReady]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const deployToken = activeSession?.deployToken || null;
  const serverSessionId = activeSession?.serverSessionId || null;


  const updateActiveSession = useCallback((updater) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSessionId ? updater(s) : s))
    );
  }, [activeSessionId]);

  const updateActiveSessionMessages = useCallback((messagesOrUpdater) => {
    updateActiveSession((s) => ({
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
    updateActiveSession((s) => ({
      ...s,
      files: typeof filesOrUpdater === 'function'
        ? filesOrUpdater(s.files)
        : filesOrUpdater,
    }));
  }, [updateActiveSession]);

  const updateActiveSessionCode = useCallback((codeOrUpdater) => {
    updateActiveSession((s) => ({
      ...s,
      generatedCode: typeof codeOrUpdater === 'function'
        ? codeOrUpdater(s.generatedCode)
        : codeOrUpdater,
    }));
  }, [updateActiveSession]);


  const newSession = useCallback(async () => {
    let newS = createDefaultSession();
    try {
      const { session } = await createServerChat(newS.title);
      newS = { ...newS, id: session.id, _server: true };
      try {
        const { session: dep } = await createSession();
        newS.serverSessionId = dep.id;
        newS.deployToken = dep.deployToken;
      } catch (err) {
        console.warn('Failed to create deploy session – deploy will not be available', err);
      }
    } catch (err) {
      console.warn('Server chat unavailable – local only', err);
    }
    setSessions((prev) => [newS, ...prev]);
    setActiveSessionId(newS.id);
  }, []);

  const loadSession = useCallback((sessionId) => {
    setActiveSessionId(sessionId);
  }, []);

  const deleteSession = useCallback((sessionId) => {
    deleteServerChat(sessionId).catch(() => {});
    setSessions((prev) => {
      const updated = prev.filter((s) => s.id !== sessionId);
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
    serverReady,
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
  const firstUser = messages.find((m) => m.isUser);
  if (firstUser && firstUser.content) {
    const text = firstUser.content.trim();
    return text.length > 40 ? text.substring(0, 40) + '...' : text;
  }
  return 'New Conversation';
}
