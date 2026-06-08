// src/pages/ai-generator/components/HistorySidebar.jsx
import React, { useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { History, Plus, MessageSquare, Trash2, Clock } from 'lucide-react';

// ─── Helpers ────────────────────────────────────────────────────────────────

const formatDate = (iso) => {
  const date = new Date(iso);
  const now = new Date();
  const diff = now - date;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const groupByDate = (sessions) => {
  const groups = {};
  const now = new Date();
  sessions.forEach((s) => {
    const d = new Date(s.createdAt);
    const diff = now - d;
    let key;
    if (diff < 86400000) key = 'Today';
    else if (diff < 172800000) key = 'Yesterday';
    else if (diff < 604800000) key = 'This Week';
    else if (diff < 2592000000) key = 'This Month';
    else key = 'Older';
    if (!groups[key]) groups[key] = [];
    groups[key].push(s);
  });
  return groups;
};

// ─── Sub-component: Single session row ──────────────────────────────────────

const SessionRow = React.memo(({ session, isActive, onSelect, onDelete }) => {
  const handleSelect = useCallback(() => onSelect(session.id), [onSelect, session.id]);
  const handleDelete = useCallback(
    (e) => { e.stopPropagation(); onDelete(session.id); },
    [onDelete, session.id],
  );

  return (
    <div
      onClick={handleSelect}
      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 cursor-pointer border
        ${isActive
          ? 'bg-blue-50 dark:bg-purple-500/10 border-blue-200 dark:border-purple-500/30 shadow-[0_0_15px_rgba(168,85,247,0.1)]'
          : 'border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800/50 hover:border-gray-200 dark:hover:border-zinc-700'
        }`}
    >
      {/* Active Indicator (small purple bar) */}
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-7 rounded-full bg-gradient-to-b from-purple-400 to-indigo-500 shadow-sm shadow-purple-500/20" />
      )}

      {/* Icon */}
      <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center transition-colors border
        ${isActive 
          ? 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-500/20 shadow-[0_0_10px_rgba(168,85,247,0.15)]' 
          : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 border-gray-200 dark:border-zinc-700 group-hover:bg-gray-200 dark:group-hover:bg-zinc-700 group-hover:text-gray-600 dark:group-hover:text-zinc-300'
        }`}
      >
        <MessageSquare className={`w-4 h-4 ${isActive ? 'text-purple-600 dark:text-purple-400' : 'text-gray-400 dark:text-zinc-500'}`} />
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800 dark:text-zinc-200 truncate leading-snug">
          {session.title || 'New Chat'}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <Clock className="w-3 h-3 text-gray-400 dark:text-zinc-500" />
          <span className="text-[11px] text-gray-500 dark:text-zinc-500">{formatDate(session.createdAt)}</span>
          {session.messageCount > 0 && (
            <span className="text-[11px] text-gray-400 dark:text-zinc-600">· {session.messageCount} msgs</span>
          )}
        </div>
      </div>

      {/* Delete */}
      <button
        onClick={handleDelete}
        className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center
                   opacity-0 group-hover:opacity-100 transition-all duration-200
                   text-gray-400 dark:text-zinc-500 hover:text-red-500 hover:bg-red-500/10 border border-transparent hover:border-red-200 dark:hover:border-red-500/20"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
});

SessionRow.displayName = 'SessionRow';

// ─── Main Component ──────────────────────────────────────────────────────────

export default function HistorySidebar({ sessions, activeSessionId, onSelect, onNewChat, onDelete }) {
  const grouped = useMemo(() => groupByDate(sessions || []), [sessions]);
  const isEmpty = !sessions || sessions.length === 0;

  return (
    <div className="relative flex flex-col h-full w-full bg-white dark:bg-zinc-950 border-r border-gray-200 dark:border-zinc-800 shadow-lg shadow-gray-200/20 dark:shadow-black/20 overflow-hidden transition-colors duration-300">
      
      {/* Soft Glow Background (Only for Dark Mode) */}
      <div className="hidden dark:block absolute inset-0 pointer-events-none">
        <motion.div
          className="absolute inset-0 pointer-events-none"
          initial={{ opacity: 0.2 }}
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-gradient-to-br from-indigo-500/15 to-purple-500/15 rounded-full blur-3xl mix-blend-screen" />
          <div className="absolute -bottom-12 -right-12 w-72 h-72 bg-gradient-to-tl from-purple-500/10 to-blue-500/10 rounded-full blur-3xl mix-blend-screen" />
        </motion.div>
      </div>

      {/* Content Layer */}
      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-zinc-800 shrink-0 bg-gray-50/80 dark:bg-zinc-900/80 backdrop-blur-sm transition-colors duration-300">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 flex items-center justify-center shadow-sm transition-colors duration-300">
              <History className="w-4 h-4 text-gray-600 dark:text-zinc-300" />
            </div>
            <span className="text-sm font-semibold text-gray-700 dark:text-zinc-200 tracking-wide">History</span>
          </div>
          <button
            onClick={onNewChat}
            className="w-8 h-8 rounded-lg flex items-center justify-center
                      bg-purple-50 dark:bg-purple-500/10 hover:bg-purple-100 dark:hover:bg-purple-500/20 border border-purple-200 dark:border-purple-500/30
                      text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-all duration-200"
            title="New Chat"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-3 space-y-6 bg-white dark:bg-zinc-950 transition-colors duration-300">
          {isEmpty ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4 py-12">
              <div className="w-14 h-14 rounded-xl bg-gray-100 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 flex items-center justify-center mb-3 shadow-inner transition-colors duration-300">
                <MessageSquare className="w-7 h-7 text-gray-500 dark:text-zinc-500" />
              </div>
              <h3 className="text-gray-600 dark:text-zinc-400 font-medium mb-1">No conversations yet</h3>
              <p className="text-sm text-gray-500 dark:text-zinc-600 mb-4">Start building your next feature.</p>
              <button
                onClick={onNewChat}
                className="px-5 py-2.5 rounded-lg bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 text-sm text-purple-600 dark:text-purple-300 hover:bg-purple-100 dark:hover:bg-purple-500/20 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Plus className="w-4 h-4" /> New chat
                </span>
              </button>
            </div>
          ) : (
            Object.entries(grouped).map(([group, items]) => (
              <div key={group}>
                <div className="flex items-center gap-3 px-1 mb-2.5">
                  <h4 className="text-[11px] font-semibold text-gray-500 dark:text-zinc-500 uppercase tracking-wider">{group}</h4>
                  <div className="h-px flex-1 bg-gray-200 dark:bg-zinc-800" />
                </div>
                <div className="space-y-2">
                  {items.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      isActive={session.id === activeSessionId}
                      onSelect={onSelect}
                      onDelete={onDelete}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}