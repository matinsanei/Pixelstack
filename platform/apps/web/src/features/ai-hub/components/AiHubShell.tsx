'use client';

import React, { useState } from 'react';
import { FiMenu, FiCopy, FiKey, FiSidebar } from 'react-icons/fi';
import { toast } from 'sonner';
import { AI_MODELS } from '../data/models';
import Sidebar from './Sidebar';
import ProviderLogo from './ProviderLogo';
import { NotificationBell } from '@/components/ui/notification-bell';
import ModelPicker from '@/components/ui/model-picker';
import { AiHubProvider, useAiHub } from './AiHubContext';

function AiHubShellInner({ children }: { children: React.ReactNode }) {
  const {
    isFa,
    activeTab,
    navigateToTab,
    selectedModel,
    setSelectedModel,
    threads,
    activeThreadId,
    handleSelectThread,
    handleNewChat,
    walletBalanceToman,
    isDark,
    toggleTheme,
    toggleLocale,
    unreadAlerts,
    markAlertsRead,
  } = useAiHub();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [desktopWidth, setDesktopWidth] = useState(272);

  return (
    <div className="min-h-[100dvh] w-full flex bg-white dark:bg-[#0B0B0E] text-zinc-900 dark:text-zinc-100">
      {/* Persistent Sidebar — never unmounts across /ai/* routes */}
      <Sidebar
        isFa={isFa}
        activeTab={activeTab}
        onSelectTab={navigateToTab}
        threads={threads}
        activeThreadId={activeThreadId}
        onSelectThread={handleSelectThread}
        onNewChat={handleNewChat}
        models={AI_MODELS}
        walletBalanceToman={walletBalanceToman}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        onToggleLocale={toggleLocale}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        desktopCollapsed={desktopCollapsed}
        onToggleDesktopCollapse={() => setDesktopCollapsed((v) => !v)}
        desktopWidth={desktopWidth}
        onResizeDesktopWidth={setDesktopWidth}
      />

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-[100dvh]">
        {/* Persistent Top Bar */}
        <header className="sticky top-0 h-14 px-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3 shrink-0 bg-white/80 dark:bg-[#0B0B0E]/80 backdrop-blur-md z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-300"
              aria-label="Open menu"
            >
              <FiMenu className="w-5 h-5" />
            </button>

            {desktopCollapsed && (
              <button
                type="button"
                onClick={() => setDesktopCollapsed(false)}
                className="hidden lg:flex p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-zinc-600 dark:text-zinc-300"
                title={isFa ? 'نمایش پنل کناری' : 'Show sidebar'}
                aria-label="Show sidebar"
              >
                <FiSidebar className="w-4 h-4" />
              </button>
            )}

            {/* Animated UI Studio ModelPicker (no mobile keyboard auto-focus) */}
            <div dir="ltr">
              <ModelPicker
                value={selectedModel.id}
                onChange={(id) => {
                  const found = AI_MODELS.find((m) => m.id === id);
                  if (found) setSelectedModel(found);
                }}
                models={AI_MODELS.map((m) => ({
                  id: m.id,
                  name: m.name,
                  provider: m.provider,
                  description: m.contextWindow,
                  icon: <ProviderLogo model={m} size={16} />,
                }))}
              />
            </div>
          </div>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <NotificationBell size={32} count={unreadAlerts} onClick={markAlertsRead} />
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(selectedModel.apiId);
                toast.success(
                  isFa
                    ? `شناسه ${selectedModel.apiId} کپی شد`
                    : `Copied ${selectedModel.apiId}`,
                );
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 h-8 rounded-xl bg-zinc-100 dark:bg-[#18181D] border border-black/5 dark:border-white/10 text-xs font-mono text-zinc-600 dark:text-zinc-300 hover:border-indigo-500/40 transition"
            >
              <FiCopy className="w-3 h-3" />
              <span>{selectedModel.apiId}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('api')}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition"
            >
              <FiKey className="w-3.5 h-3.5" />
              <span>{isFa ? 'دریافت API Key' : 'Get API Key'}</span>
            </button>
          </div>
        </header>

        {/* Only the active page content swaps here — Sidebar & Topbar stay mounted! */}
        <div className="flex-1 flex flex-col">{children}</div>
      </div>
    </div>
  );
}

export default function AiHubShell({ children }: { children: React.ReactNode }) {
  return (
    <AiHubProvider>
      <AiHubShellInner>{children}</AiHubShellInner>
    </AiHubProvider>
  );
}
