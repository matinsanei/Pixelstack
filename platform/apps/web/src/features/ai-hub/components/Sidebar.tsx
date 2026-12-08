'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  FiPlus,
  FiMessageSquare,
  FiCompass,
  FiKey,
  FiCreditCard,
  FiSun,
  FiMoon,
  FiGlobe,
  FiX,
  FiZap,
  FiLayers,
  FiServer,
  FiSidebar,
} from 'react-icons/fi';
import type { ChatThread, AiModel } from '../data/models';
import ProviderLogo from './ProviderLogo';

export type HubTab = 'chat' | 'explore' | 'api' | 'mcp' | 'billing' | 'studio';

interface SidebarProps {
  isFa: boolean;
  activeTab: HubTab;
  onSelectTab: (tab: HubTab) => void;
  threads: ChatThread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onNewChat: () => void;
  models: AiModel[];
  walletBalanceToman: number;
  isDark: boolean;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  desktopCollapsed: boolean;
  onToggleDesktopCollapse: () => void;
  desktopWidth: number;
  onResizeDesktopWidth: (width: number) => void;
}

export default function Sidebar({
  isFa,
  activeTab,
  onSelectTab,
  threads,
  activeThreadId,
  onSelectThread,
  onNewChat,
  models,
  walletBalanceToman,
  isDark,
  onToggleTheme,
  onToggleLocale,
  mobileOpen,
  onCloseMobile,
  desktopCollapsed,
  onToggleDesktopCollapse,
  desktopWidth,
  onResizeDesktopWidth,
}: SidebarProps) {
  const draggingRef = React.useRef(false);

  const [isResizing, setIsResizing] = React.useState(false);

  React.useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const next = isFa ? window.innerWidth - e.clientX : e.clientX;
      onResizeDesktopWidth(Math.min(400, Math.max(220, next)));
    };
    const onUp = () => {
      draggingRef.current = false;
      setIsResizing(false);
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isFa, onResizeDesktopWidth]);
  const navItems: { id: HubTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    {
      id: 'chat',
      label: isFa ? 'چت و تست مدل' : 'Chat & Playground',
      icon: <FiMessageSquare className="w-4 h-4" />,
    },
    {
      id: 'explore',
      label: isFa ? 'اکسپلور مدل‌ها' : 'Explore Models',
      icon: <FiCompass className="w-4 h-4" />,
      badge: `${models.length}`,
    },
    {
      id: 'api',
      label: isFa ? 'کلیدهای API و کد' : 'API Keys & Docs',
      icon: <FiKey className="w-4 h-4" />,
    },
    {
      id: 'mcp',
      label: isFa ? 'سرورهای MCP' : 'MCP Servers',
      icon: <FiServer className="w-4 h-4" />,
    },
    {
      id: 'billing',
      label: isFa ? 'کیف پول و تعرفه' : 'Billing & Credits',
      icon: <FiCreditCard className="w-4 h-4" />,
    },
    {
      id: 'studio',
      label: isFa ? 'استودیو کامپوننت' : 'UI Studio',
      icon: <FiLayers className="w-4 h-4" />,
      badge: '32',
    },
  ];

  const content = (
    <aside
      style={{ width: mobileOpen ? 272 : desktopWidth }}
      className="flex flex-col h-full bg-[#F7F7F8] dark:bg-[#111115] border-e border-black/10 dark:border-white/10 select-none"
    >
      {/* Top Brand Header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-black/5 dark:border-white/5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/images/logo.png"
            alt="Artemify"
            className="w-8 h-8 rounded-lg object-contain shrink-0 hidden dark:block"
          />
          <img
            src="/images/logo-dark.png"
            alt="Artemify"
            className="w-8 h-8 rounded-lg object-contain shrink-0 dark:hidden"
          />
          <div className="leading-tight min-w-0">
            <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
              Artemify AI
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {isFa ? 'گیت‌وی یکپارچه API' : 'Unified AI API Hub'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleDesktopCollapse}
            className="hidden lg:flex p-1.5 rounded-lg text-zinc-500 hover:bg-black/5 dark:hover:bg-white/10"
            title={isFa ? 'مخفی کردن پنل' : 'Hide sidebar'}
            aria-label="Hide sidebar"
          >
            <FiSidebar className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close sidebar"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* New Chat Primary Button */}
      <div className="p-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 h-10 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition"
        >
          <FiPlus className="w-4 h-4" />
          <span>{isFa ? 'گفتگوی جدید' : 'New Chat'}</span>
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="px-2.5 space-y-1 shrink-0">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                  : 'text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-zinc-600 dark:text-zinc-300">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Recent Threads (Poe-style quick history) */}
      <div className="mt-4 px-3 flex-1 overflow-y-auto min-h-0" data-lenis-prevent>
        <div className="px-2 pb-2 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500">
          {isFa ? 'گفتگوهای اخیر' : 'Recent Chats'}
        </div>
        {threads.length === 0 ? (
          <div className="px-2 py-3 text-xs text-zinc-400 dark:text-zinc-500">
            {isFa ? 'هنوز گفتگویی ثبت نشده' : 'No conversations yet'}
          </div>
        ) : (
          <div className="space-y-1">
            {threads.map((thread) => {
              const model = models.find((m) => m.id === thread.modelId);
              const isSelected = activeTab === 'chat' && activeThreadId === thread.id;
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => {
                    onSelectThread(thread.id);
                    onCloseMobile();
                  }}
                  className={`w-full text-start px-2.5 py-2 rounded-xl transition flex items-center gap-2.5 ${
                    isSelected
                      ? 'bg-black/5 dark:bg-white/10 text-zinc-900 dark:text-zinc-100'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  <ProviderLogo model={model} size={15} />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium truncate">{thread.title}</div>
                    <div className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate">
                      {model?.name || thread.modelId}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Wallet + Theme + Locale */}
      <div className="p-3 border-t border-black/5 dark:border-white/5 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectTab('billing');
            onCloseMobile();
          }}
          className="w-full p-3 rounded-xl bg-white dark:bg-[#18181D] border border-black/10 dark:border-white/10 text-start hover:border-indigo-500/40 transition"
        >
          <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
            <span>{isFa ? 'موجودی کیف پول API' : 'API Credit Balance'}</span>
            <span className="text-emerald-500 font-semibold">
              {isFa ? 'فعال' : 'Active'}
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              <span dir="ltr" className="inline-block">
                {walletBalanceToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
              </span>{' '}
              <span className="text-xs font-normal text-zinc-500">
                {isFa ? 'تومان' : 'IRT'}
              </span>
            </span>
            <span className="text-[11px] text-indigo-500 font-medium">
              {isFa ? '+ افزایش اعتبار' : '+ Top up'}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-xl border border-black/10 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5 transition"
          >
            {isDark ? <FiSun className="w-3.5 h-3.5" /> : <FiMoon className="w-3.5 h-3.5" />}
            <span>{isDark ? (isFa ? 'روشن' : 'Light') : (isFa ? 'تیره' : 'Dark')}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLocale}
            className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-xl border border-black/10 dark:border-white/10 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5 transition"
          >
            <FiGlobe className="w-3.5 h-3.5" />
            <span>{isFa ? 'English' : 'فارسی'}</span>
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sticky & animated resizable sidebar */}
      <AnimatePresence initial={false}>
        {!desktopCollapsed && (
          <motion.div
            key="desktop-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: desktopWidth + 4, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={
              isResizing
                ? { duration: 0 }
                : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
            }
            className="hidden lg:flex sticky top-0 h-[100dvh] shrink-0 overflow-hidden"
          >
            {content}
            <div
              onMouseDown={() => {
                draggingRef.current = true;
                setIsResizing(true);
                document.body.style.cursor = 'col-resize';
              }}
              title={isFa ? 'تغییر عرض پنل' : 'Drag to resize sidebar'}
              className="w-1 hover:w-1.5 bg-transparent hover:bg-indigo-500/40 cursor-col-resize transition-colors shrink-0"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile animated slide drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={onCloseMobile}
            />
            <motion.div
              initial={{ x: isFa ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isFa ? '100%' : '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="relative z-10 h-full"
            >
              {content}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
