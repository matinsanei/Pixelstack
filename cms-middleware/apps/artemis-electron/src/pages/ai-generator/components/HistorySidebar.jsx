import React, { useCallback, useMemo } from 'react';
import { History, Plus, MessageSquare, Trash2, Clock } from 'lucide-react';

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

const SessionRow = React.memo(({ session, isActive, onSelect, onDelete }) => {
  const handleSelect = useCallback(() => onSelect(session.id), [onSelect, session.id]);
  const handleDelete = useCallback(
    (e) => { e.stopPropagation(); onDelete(session.id); },
    [onDelete, session.id],
  );

  return (
    <div
      onClick={handleSelect}
      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150 cursor-pointer border
        ${isActive
          ? 'bg-white/[0.06] border-white/[0.1] text-white'
          : 'border-transparent hover:bg-white/[0.04] hover:border-white/[0.06] text-white/60'
        }`}
    >
      {isActive && (
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-7 rounded-full bg-indigo-500" />
      )}

      <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors border
        ${isActive
          ? 'bg-white/[0.06] border-white/[0.1] text-white/70'
          : 'bg-white/[0.03] border-white/[0.06] text-white/30 group-hover:text-white/50'
        }`}
      >
        <MessageSquare className="w-3.5 h-3.5" />
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate leading-snug">
          {session.title || 'New Chat'}
        </p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <Clock className="w-3 h-3 text-white/25" />
          <span className="text-[11px] text-white/30">{formatDate(session.createdAt)}</span>
          {session.messageCount > 0 && (
            <span className="text-[11px] text-white/20">· {session.messageCount} msgs</span>
          )}
        </div>
      </div>

      <button
        onClick={handleDelete}
        className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center
                   opacity-0 group-hover:opacity-100 transition-all duration-150
                   text-white/30 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
});

SessionRow.displayName = 'SessionRow';

export default function HistorySidebar({ sessions, activeSessionId, onSelect, onNewChat, onDelete }) {
  const grouped = useMemo(() => groupByDate(sessions || []), [sessions]);
  const isEmpty = !sessions || sessions.length === 0;

  return (
    <div className="relative flex flex-col h-full w-full bg-[#050505] border-r border-white/[0.08] overflow-hidden">
      <div className="relative z-10 flex flex-col h-full">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
              <History className="w-4 h-4 text-white/40" />
            </div>
            <span className="text-sm font-semibold text-white/70 tracking-wide">History</span>
          </div>
          <button
            onClick={onNewChat}
            className="w-8 h-8 rounded-lg flex items-center justify-center
                      bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08]
                      text-white/40 hover:text-white/70 transition-all duration-150"
            title="New Chat"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 py-3 space-y-5">
          {isEmpty ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-4 py-12">
              <div className="w-14 h-14 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-3">
                <MessageSquare className="w-7 h-7 text-white/15" />
              </div>
              <h3 className="text-white/40 font-medium mb-1">No conversations yet</h3>
              <p className="text-sm text-white/25 mb-4">Start building your next feature.</p>
              <button
                onClick={onNewChat}
                className="px-5 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-sm text-white/50 hover:text-white/70 hover:bg-white/[0.08] transition-colors"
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
                  <h4 className="text-[11px] font-semibold text-white/30 uppercase tracking-wider">{group}</h4>
                  <div className="h-px flex-1 bg-white/[0.06]" />
                </div>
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
    </div>
  );
}
