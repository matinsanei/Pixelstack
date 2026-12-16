'use client';

import React, { createContext, useContext, useState, useRef, useEffect } from 'react';
import { useLocale } from 'next-intl';
import { useRouter, usePathname } from '@/i18n/navigation';
import { toast } from 'sonner';
import { useAuth } from '@/core/providers/AuthContext';
import {
  AI_MODELS,
  INITIAL_API_KEYS,
  INITIAL_MCP_SERVERS,
  INITIAL_USAGE_LOGS,
  type AiModel,
  type ChatMessage,
  type ChatThread,
  type ApiKeyItem,
  type McpServerItem,
  type UsageLogItem,
} from '../data/models';
import type { HubTab } from './Sidebar';

export const TAB_ROUTES: Record<HubTab, string> = {
  chat: '/ai',
  explore: '/ai/models',
  api: '/ai/api-keys',
  mcp: '/ai/mcp',
  billing: '/ai/billing',
  studio: '/ai/studio',
};

interface AiHubContextValue {
  isFa: boolean;
  activeTab: HubTab;
  navigateToTab: (tab: HubTab) => void;
  selectedModel: AiModel;
  setSelectedModel: (m: AiModel) => void;
  threads: ChatThread[];
  activeThreadId: string | null;
  activeMessages: ChatMessage[];
  isStreaming: boolean;
  handleNewChat: () => void;
  handleSelectThread: (id: string) => void;
  handleSendMessage: (
    content: string,
    systemPrompt?: string,
    replyTo?: ChatMessage['replyTo'],
  ) => void;
  handleStopStreaming: () => void;
  handleToggleReaction: (messageId: string, reaction: string) => void;
  walletBalanceToman: number;
  topUpWallet: (amount: number) => void;
  apiKeys: ApiKeyItem[];
  handleCreateKey: (opts: {
    name: string;
    limitToman: number;
    rpmLimit: number;
    expiresIn: string;
    allowedModels: string[];
    permissions: string[];
  }) => string;
  handleToggleKeyStatus: (id: string) => void;
  handleRevokeKey: (id: string) => void;
  mcpServers: McpServerItem[];
  handleAddMcp: (server: Omit<McpServerItem, 'id' | 'latencyMs' | 'callsToday'>) => void;
  handleToggleMcp: (id: string) => void;
  handleRemoveMcp: (id: string) => void;
  usageLogs: UsageLogItem[];
  isDark: boolean;
  toggleTheme: () => void;
  toggleLocale: () => void;
  unreadAlerts: number;
  markAlertsRead: () => void;
}

const AiHubContext = createContext<AiHubContextValue | null>(null);

export function useAiHub() {
  const ctx = useContext(AiHubContext);
  if (!ctx) throw new Error('useAiHub must be used inside AiHubProvider');
  return ctx;
}

function getTabFromPathname(pathname: string | null): HubTab {
  if (!pathname) return 'chat';
  if (pathname.includes('/ai/models')) return 'explore';
  if (pathname.includes('/ai/api-keys')) return 'api';
  if (pathname.includes('/ai/mcp')) return 'mcp';
  if (pathname.includes('/ai/billing')) return 'billing';
  if (pathname.includes('/ai/studio')) return 'studio';
  return 'chat';
}

export function AiHubProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale();
  const isFa = locale === 'fa';
  const router = useRouter();
  const pathname = usePathname();
  const { accessToken } = useAuth();

  const activeTab = getTabFromPathname(pathname);

  const [selectedModel, setSelectedModel] = useState<AiModel>(AI_MODELS[0]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  const [walletBalanceToman, setWalletBalanceToman] = useState(250000);
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>(INITIAL_API_KEYS);
  const [mcpServers, setMcpServers] = useState<McpServerItem[]>(INITIAL_MCP_SERVERS);
  const [usageLogs, setUsageLogs] = useState<UsageLogItem[]>(INITIAL_USAGE_LOGS);
  const [isDark, setIsDark] = useState(true);
  const [unreadAlerts, setUnreadAlerts] = useState(2);

  const streamAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const navigateToTab = (tab: HubTab) => {
    const target = TAB_ROUTES[tab];
    if (pathname !== target) {
      router.push(target);
    }
  };

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      try {
        localStorage.setItem('theme', 'dark');
      } catch (_) {}
    } else {
      document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem('theme', 'light');
      } catch (_) {}
    }
  };

  const toggleLocale = () => {
    const nextLocale = isFa ? 'en' : 'fa';
    router.replace(pathname || '/ai', { locale: nextLocale });
  };

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;
  const activeMessages = activeThread?.messages || [];

  const handleNewChat = () => {
    streamAbortRef.current?.abort();
    setIsStreaming(false);
    setActiveThreadId(null);
    navigateToTab('chat');
  };

  const handleSelectThread = (id: string) => {
    streamAbortRef.current?.abort();
    setIsStreaming(false);
    setActiveThreadId(id);
    const found = threads.find((t) => t.id === id);
    if (found) {
      const m = AI_MODELS.find((model) => model.id === found.modelId);
      if (m) setSelectedModel(m);
    }
    navigateToTab('chat');
  };

  const handleStopStreaming = () => {
    streamAbortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleSendMessage = async (
    content: string,
    systemPrompt?: string,
    replyTo?: ChatMessage['replyTo'],
  ) => {
    const MAX_CONTENT_CHARS = 8000;
    const MAX_BODY_BYTES = 256 * 1024;
    const rawOutboundContent = replyTo
      ? `[Replying to ${replyTo.sender}: "${replyTo.excerpt}"]\n\n${content}`
      : content;
    if (rawOutboundContent.length > MAX_CONTENT_CHARS) {
      toast.error(
        isFa
          ? `پیام بیش از حد طولانی است (حداکثر ${MAX_CONTENT_CHARS} کاراکتر).`
          : `Message is too long (maximum ${MAX_CONTENT_CHARS} characters).`,
      );
      return;
    }

    const model = selectedModel;
    const now = new Date().toLocaleTimeString(isFa ? 'fa-IR' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content,
      ...(replyTo ? { replyTo } : {}),
      createdAt: now,
    };

    const assistantId = `msg-a-${Date.now() + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      modelId: model.id,
      modelName: model.name,
      createdAt: now,
    };

    const priorMessages = activeMessages
      .filter((m) => typeof m.content === 'string' && m.content.length > 0)
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, MAX_CONTENT_CHARS),
      }))
      .slice(-29);

    const currentOutboundContent = (
      replyTo
        ? `[Replying to ${replyTo.sender}: "${replyTo.excerpt}"]\n\n${content}`
        : content
    ).slice(0, MAX_CONTENT_CHARS);
    const currentOutboundMsg = { role: 'user' as const, content: currentOutboundContent };
    const boundedSystemPrompt = systemPrompt ? systemPrompt.slice(0, MAX_CONTENT_CHARS) : systemPrompt;

    const textEncoder = new TextEncoder();
    const trimmedHistory = [...priorMessages];
    const buildBody = (hist: typeof trimmedHistory) =>
      JSON.stringify({
        modelId: model.id,
        systemPrompt: boundedSystemPrompt,
        messages: [...hist, currentOutboundMsg],
      });
    let requestBody = buildBody(trimmedHistory);
    while (trimmedHistory.length > 0 && textEncoder.encode(requestBody).length > MAX_BODY_BYTES) {
      trimmedHistory.shift();
      requestBody = buildBody(trimmedHistory);
    }

    let targetThreadId = activeThreadId;
    if (!targetThreadId) {
      targetThreadId = `thread-${Date.now()}`;
      const newThread: ChatThread = {
        id: targetThreadId,
        title: content.slice(0, 42) + (content.length > 42 ? '...' : ''),
        modelId: model.id,
        updatedAt: now,
        messages: [userMsg, placeholderAssistant],
      };
      setThreads((prev) => [newThread, ...prev]);
      setActiveThreadId(targetThreadId);
    } else {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === targetThreadId
            ? {
                ...t,
                modelId: model.id,
                updatedAt: now,
                messages: [...t.messages, userMsg, placeholderAssistant],
              }
            : t,
        ),
      );
    }

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;
    setIsStreaming(true);

    const updateAssistant = (text: string, meta?: { tokens: number; latencyMs: number; costToman: number }) => {
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== targetThreadId) return t;
          return {
            ...t,
            messages: t.messages.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: text,
                    ...(meta ? meta : {}),
                  }
                : m,
            ),
          };
        }),
      );
    };

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: requestBody,
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errPayload = await res.json().catch(() => null);
        const detail = errPayload?.error ? `: ${errPayload.error}` : '';
        throw new Error(`API status ${res.status}${detail}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let targetText = '';
      let displayedLen = 0;
      let streamDoneMeta: { promptTokens: number; completionTokens: number; latencyMs: number } | null = null;
      let rafId = 0;
      let finished = false;

      const finishStream = (meta: { promptTokens: number; completionTokens: number; latencyMs: number }) => {
        if (finished) return;
        finished = true;
        const promptTokens = meta.promptTokens || Math.max(24, content.length * 2);
        const completionTokens = meta.completionTokens || Math.max(32, Math.round(targetText.length / 3));
        const latencyMs = meta.latencyMs || model.latencyMs;
        const costToman = Math.max(
          15,
          Math.round(
            (promptTokens * model.inputPriceToman + completionTokens * model.outputPriceToman) /
              1_000_000,
          ),
        );
        updateAssistant(targetText, {
          tokens: promptTokens + completionTokens,
          latencyMs,
          costToman,
        });
        setWalletBalanceToman((bal) => Math.max(0, bal - costToman));
        setUsageLogs((prev) => [
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
            modelApiId: model.apiId,
            promptTokens,
            completionTokens,
            costToman,
            latencyMs,
            status: 200,
          },
          ...prev,
        ]);
        setIsStreaming(false);
      };

      let lastTick = 0;
      let nextDelay = 28;
      const pump = (nowMs: number) => {
        if (controller.signal.aborted) return;
        if (nowMs - lastTick >= nextDelay) {
          lastTick = nowMs;
          if (displayedLen < targetText.length) {
            const backlog = targetText.length - displayedLen;
            // Advance by word/token boundaries with natural cadence so words &
            // markdown tokens don't chop mid-character.
            const wordsPerTick = backlog > 300 ? 4 : backlog > 100 ? 2 : 1;
            let cursor = displayedLen;
            for (let w = 0; w < wordsPerTick && cursor < targetText.length; w++) {
              const nextSpace = targetText.indexOf(' ', cursor + 1);
              const nextNewline = targetText.indexOf('\n', cursor + 1);
              let boundary = -1;
              if (nextSpace !== -1 && nextNewline !== -1) {
                boundary = Math.min(nextSpace, nextNewline);
              } else {
                boundary = Math.max(nextSpace, nextNewline);
              }
              cursor = boundary === -1 ? targetText.length : boundary + 1;
            }
            displayedLen = Math.min(targetText.length, cursor);
            updateAssistant(targetText.slice(0, displayedLen));
            // Slight organic jitter (24ms–48ms) so it never feels metronomic
            nextDelay = backlog > 200 ? 18 : 24 + ((displayedLen * 7) % 24);
          } else if (streamDoneMeta) {
            finishStream(streamDoneMeta);
            return;
          }
        }
        rafId = requestAnimationFrame(pump);
      };
      rafId = requestAnimationFrame(pump);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;

          try {
            const evt = JSON.parse(jsonStr);
            if (evt.text) {
              targetText += evt.text;
            }
            if (evt.done) {
              streamDoneMeta = {
                promptTokens: evt.promptTokens || 0,
                completionTokens: evt.completionTokens || 0,
                latencyMs: evt.latencyMs || model.latencyMs,
              };
            }
          } catch {
            // ignore partial JSON
          }
        }
      }

      if (!streamDoneMeta) {
        streamDoneMeta = {
          promptTokens: Math.max(24, content.length * 2),
          completionTokens: Math.max(32, Math.round(targetText.length / 3)),
          latencyMs: model.latencyMs,
        };
      }
      if (displayedLen >= targetText.length) {
        cancelAnimationFrame(rafId);
        finishStream(streamDoneMeta);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setIsStreaming(false);
        return;
      }
      const errMsg = err instanceof Error ? err.message : 'Request failed';
      updateAssistant(
        isFa
          ? `⚠️ خطا در ارسال درخواست (${errMsg}). لطفاً دوباره تلاش کنید.`
          : `⚠️ Request failed (${errMsg}). Please try again.`,
      );
      toast.error(isFa ? 'ارسال پیام ناموفق بود.' : 'Failed to get AI response.');
      setIsStreaming(false);
    }
  };

  const handleCreateKey = (opts: {
    name: string;
    limitToman: number;
    rpmLimit: number;
    expiresIn: string;
    allowedModels: string[];
    permissions: string[];
  }): string => {
    const randomHex = Math.random().toString(16).slice(2, 10);
    const fullSecret = `sk-art-live-${randomHex}9f2a8c14`;
    const newItem: ApiKeyItem = {
      id: `key-${Date.now()}`,
      name: opts.name,
      prefix: `sk-art-live-${randomHex.slice(0, 4)}••••••8c14`,
      createdAt: isFa ? 'هم‌اکنون' : 'Just now',
      lastUsed: isFa ? 'هنوز استفاده نشده' : 'Never',
      lastUsedEn: 'Never',
      usageToman: 0,
      limitToman: opts.limitToman,
      rpmLimit: opts.rpmLimit,
      expiresIn: opts.expiresIn,
      allowedModels: opts.allowedModels,
      permissions: opts.permissions,
      status: 'active',
    };
    setApiKeys((prev) => [newItem, ...prev]);
    return fullSecret;
  };

  const handleToggleKeyStatus = (id: string) => {
    setApiKeys((prev) =>
      prev.map((k) => {
        if (k.id !== id || k.status === 'revoked') return k;
        const nextStatus = k.status === 'active' ? 'paused' : 'active';
        return { ...k, status: nextStatus };
      }),
    );
  };

  const handleRevokeKey = (id: string) => {
    setApiKeys((prev) =>
      prev.map((k) => (k.id === id ? { ...k, status: 'revoked' } : k)),
    );
    toast.info(isFa ? 'کلید API لغو شد' : 'API key revoked');
  };

  const handleToggleReaction = (messageId: string, reaction: string) => {
    setThreads((prev) =>
      prev.map((t) => ({
        ...t,
        messages: t.messages.map((m) => {
          if (m.id !== messageId) return m;
          const current = { ...(m.reactions || {}) };
          if (current[reaction]) {
            delete current[reaction];
          } else {
            current[reaction] = 1;
          }
          return { ...m, reactions: current };
        }),
      })),
    );
  };

  const handleAddMcp = (
    server: Omit<McpServerItem, 'id' | 'latencyMs' | 'callsToday'>,
  ) => {
    setMcpServers((prev) => [
      {
        ...server,
        id: `mcp-${Date.now()}`,
        latencyMs: 35,
        callsToday: 0,
      },
      ...prev,
    ]);
  };

  const handleToggleMcp = (id: string) => {
    setMcpServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s)),
    );
  };

  const handleRemoveMcp = (id: string) => {
    setMcpServers((prev) => prev.filter((s) => s.id !== id));
    toast.info(isFa ? 'سرور MCP حذف شد' : 'MCP server removed');
  };

  const topUpWallet = (amount: number) => {
    setWalletBalanceToman((prev) => prev + amount);
  };

  const markAlertsRead = () => {
    setUnreadAlerts(0);
    toast.info(
      isFa
        ? 'همه هشدارهای مصرف API خوانده شد'
        : 'All API usage alerts marked as read',
    );
  };

  return (
    <AiHubContext.Provider
      value={{
        isFa,
        activeTab,
        navigateToTab,
        selectedModel,
        setSelectedModel,
        threads,
        activeThreadId,
        activeMessages,
        isStreaming,
        handleNewChat,
        handleSelectThread,
        handleSendMessage,
        handleStopStreaming,
        handleToggleReaction,
        walletBalanceToman,
        topUpWallet,
        apiKeys,
        handleCreateKey,
        handleToggleKeyStatus,
        handleRevokeKey,
        mcpServers,
        handleAddMcp,
        handleToggleMcp,
        handleRemoveMcp,
        usageLogs,
        isDark,
        toggleTheme,
        toggleLocale,
        unreadAlerts,
        markAlertsRead,
      }}
    >
      {children}
    </AiHubContext.Provider>
  );
}
