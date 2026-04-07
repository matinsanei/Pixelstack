
"use client";

import { Bell, X, Check, ArrowRight } from "lucide-react";

import { useState } from "react";

const notifs = [
  {
    id: 1,
    type: "collab",
    message: "alex.chen wants to collaborate on your idea",
    time: "Just now",
    unread: true,
    actionable: true,
  },
  {
    id: 2,
    type: "ai",
    message: "AI analysis ready for Quantum-Inspired Graph",
    time: "5m ago",
    unread: true,
    actionable: false,
  },
  {
    id: 3,
    type: "fork",
    message: "Your idea was forked 3 times today",
    time: "1h ago",
    unread: false,
    actionable: false,
  },
];

export function NotificationsPanel() {
  const [items, setItems] = useState(notifs);

  const dismiss = (id: number) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = items.filter((n) => n.unread).length;

  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800/60">
        <div className="flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-zinc-400" />
          <span className="text-sm font-semibold text-white">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-xs font-bold bg-violet-500 text-white min-w-[20px] text-center">
              {unreadCount}
            </span>
          )}
        </div>
        <button className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 transition-colors">
          All
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Items */}
      <div className="divide-y divide-white/4">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <Check className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
            <p className="text-xs text-zinc-500">All caught up!</p>
          </div>
        ) : (
          items.map((notif) => (
<div
  key={notif.id}
  className={`flex items-start gap-2 px-4 py-3 hover:bg-zinc-900/40 transition-colors group ${
    notif.unread ? "bg-violet-500/[0.03]" : ""
  }`}
>

              {notif.unread && (
                <div className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0 mt-1.5" />
              )}
              {!notif.unread && <div className="w-1.5 flex-shrink-0" />}

              <div className="flex-1 min-w-0">
                <p className="text-xs text-zinc-300 leading-relaxed">
                  {notif.message}
                </p>
                <p className="text-xs text-zinc-600 mt-0.5">{notif.time}</p>
                {notif.actionable && (
                  <div className="flex gap-2 mt-2">
                    <button className="text-xs px-2 py-1 rounded-lg bg-violet-500/20 text-violet-300 hover:bg-violet-500/30 transition-colors font-medium">
                      Accept
                    </button>
                    <button className="text-xs px-2 py-1 rounded-lg bg-zinc-800/50 text-zinc-400 hover:bg-zinc-700/50 transition-colors">
                      Decline
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={() => dismiss(notif.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-zinc-700/50 text-zinc-600 hover:text-zinc-400 transition-all flex-shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}