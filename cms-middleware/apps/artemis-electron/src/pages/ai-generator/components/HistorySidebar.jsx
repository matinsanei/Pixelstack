// src/pages/ai-generator/components/HistorySidebar.jsx
import React, { useCallback, useMemo } from 'react';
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
      className={`group flex items-center gap-2.5 px-2.5 py-2 rounded-lg cursor-pointer transition-all text-sm
        ${isActive
          ? 'bg-purple-500/10 border border-purple-400/20 shadow-[0_0_8px_rgba(168,85,247,0.15)]'
          : 'border border-transparent hover:bg-white/[0.03] hover:border-white/5'
        }`}
    >
      {/* Icon */}
      <div className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center transition-colors
        ${isActive ? 'bg-purple-500/15' : 'bg-white/[0.03] group-hover:bg-white/[0.06]'}`}
      >
        <MessageSquare className={`w-3.5 h-3.5 ${isActive ? 'text-purple-400' : 'text-white/35'}`} />
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <p className="text-[13px] text-white/75 truncate leading-snug">{session.title || 'New Chat'}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <Clock className="w-3 h-3 text-white/25" />
          <span className="text-[11px] text-white/35">{formatDate(session.createdAt)}</span>
          {session.messageCount > 0 && (
            <span className="text-[11px] text-white/25">· {session.messageCount} msgs</span>
          )}
        </div>
      </div>

      {/* Delete */}
      <button
        onClick={handleDelete}
        className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center
                   opacity-0 group-hover:opacity-100 transition-opacity
                   text-white/25 hover:text-red-400 hover:bg-red-500/10"
      >
        <Trash2 className="w-3.5 h-3.5" />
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
    <div className="flex flex-col h-full bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-purple-500/20 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-purple-500/10 border border-purple-400/20 flex items-center justify-center">
            <History className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <span className="text-xs font-semibold text-white/75 uppercase tracking-wider">History</span>
        </div>
        <button
          onClick={onNewChat}
          className="w-6 h-6 rounded-lg flex items-center justify-center
                     text-white/40 hover:text-white hover:bg-white/10 transition-colors"
          title="New Chat"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2 space-y-3">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4 py-8">
            <MessageSquare className="w-8 h-8 text-white/15 mb-2" />
            <p className="text-xs text-white/30">No conversations yet</p>
            <button
              onClick={onNewChat}
              className="mt-2 px-3 py-1.5 rounded-lg bg-purple-500/10 border border-purple-400/20 text-xs text-purple-300 hover:bg-purple-500/20 transition-colors"
            >
              Start new chat
            </button>
          </div>
        ) : (
          Object.entries(grouped).map(([group, items]) => (
            <div key={group}>
              <p className="text-[11px] font-medium text-white/35 px-2 mb-1.5">{group}</p>
              <div className="space-y-1">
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
  );
}