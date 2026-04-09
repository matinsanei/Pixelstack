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
    <div className="rounded-2xl bg-[#141419] border border-white/10 overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-gray-400" />
          <span className="text-sm font-semibold text-white">
            Notifications
          </span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-xs font-bold bg-purple-600/20 text-purple-400 min-w-[20px] text-center border border-purple-500/20">
              {unreadCount}
            </span>
          )}
        </div>
        <button className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors">
          All
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Items */}
      <div className="divide-y divide-white/5">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <Check className="w-5 h-5 text-emerald-400 mx-auto mb-2" />
            <p className="text-xs text-gray-500">All caught up!</p>
          </div>
        ) : (
          items.map((notif) => (
            <div
              key={notif.id}
              className={`flex items-start gap-2 px-4 py-3 hover:bg-white/5 transition-colors group ${
                notif.unread ? "bg-purple-600/[0.03]" : ""
              }`}
            >
              {notif.unread && (
                <div className="w-1.5 h-1.5 rounded-full bg-purple-400 flex-shrink-0 mt-1.5" />
              )}
              {!notif.unread && <div className="w-1.5 flex-shrink-0" />}

              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-300 leading-relaxed">
                  {notif.message}
                </p>
                <p className="text-xs text-gray-600 mt-0.5">{notif.time}</p>
                {notif.actionable && (
                  <div className="flex gap-2 mt-2">
                    <button className="text-xs px-2 py-1 rounded-lg bg-purple-600/20 text-purple-300 hover:bg-purple-600/30 transition-colors font-medium border border-purple-500/20">
                      Accept
                    </button>
                    <button className="text-xs px-2 py-1 rounded-lg bg-white/5 text-gray-400 hover:bg-white/10 transition-colors border border-white/5">
                      Decline
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={() => dismiss(notif.id)}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-white/10 text-gray-600 hover:text-gray-400 transition-all flex-shrink-0"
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
