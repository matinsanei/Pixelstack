
"use client";

import {
  GitFork,
  MessageSquare,
  Star,
  Plus,
  UserPlus,
  Zap,
  ArrowRight,
} from "lucide-react";


const activities = [
  {
    id: 1,
    type: "fork",
    icon: GitFork,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    user: "alex.chen",
    avatar: "AC",
    action: "forked your idea",
    target: "Distributed AI Mesh Network",
    time: "2m ago",
    unread: true,
  },
  {
    id: 2,
    type: "comment",
    icon: MessageSquare,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    user: "sara.k",
    avatar: "SK",
    action: "commented on",
    target: "Quantum-Inspired Sorting Algorithm",
    time: "14m ago",
    unread: true,
  },
  {
    id: 3,
    type: "star",
    icon: Star,
    color: "text-yellow-400",
    bg: "bg-yellow-500/10",
    user: "dev.rahim",
    avatar: "DR",
    action: "starred",
    target: "Self-Healing Database Architecture",
    time: "1h ago",
    unread: false,
  },
  {
    id: 4,
    type: "create",
    icon: Plus,
    color: "text-violet-400",
    bg: "bg-violet-500/10",
    user: "you",
    avatar: "ME",
    action: "created",
    target: "Neural Interface Protocol v2",
    time: "3h ago",
    unread: false,
  },
  {
    id: 5,
    type: "collab",
    icon: UserPlus,
    color: "text-pink-400",
    bg: "bg-pink-500/10",
    user: "maria.l",
    avatar: "ML",
    action: "joined your workspace",
    target: "AI Research Lab",
    time: "5h ago",
    unread: false,
  },
  {
    id: 6,
    type: "ai",
    icon: Zap,
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
    user: "Aidea AI",
    avatar: "AI",
    action: "completed analysis on",
    target: "Decentralized Identity Graph",
    time: "8h ago",
    unread: false,
  },
];

export function ActivityFeed() {
  return (
    <div className="h-full rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/60">
        <div>
          <h3 className="text-sm font-semibold text-white">Activity Feed</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            2 unread notifications
          </p>
        </div>
        <button className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 transition-colors">
          View all
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

{/* Feed Items */}
<div className="divide-y divide-white/4">
  {activities.map((item) => {
    const Icon = item.icon;
    return (
      <div
        key={item.id}
        className={`flex items-start gap-3 px-5 py-4 hover:bg-zinc-900/40 transition-colors cursor-pointer ${
          item.unread ? "bg-violet-500/[0.04]" : ""
        }`}
      >
        {/* Avatar */}
        <div className="relative flex-shrink-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center">
            <span className="text-xs font-bold text-zinc-300">
              {item.avatar}
            </span>
          </div>

          {/* Activity type badge */}
          <div
            className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-[#0a0a0f] ${item.bg}`}
          >
            <Icon className={`w-2.5 h-2.5 ${item.color}`} />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-xs text-zinc-300 leading-relaxed">
            <span className="font-semibold text-white">
              {item.user}
            </span>{" "}
            {item.action}{" "}
            <span className="font-medium text-zinc-200 hover:text-violet-300 transition-colors truncate">
              {item.target}
            </span>
          </p>
          <p className="text-xs text-zinc-600 mt-0.5">{item.time}</p>
        </div>

        {/* Unread dot */}
        {item.unread && (
          <div className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0 mt-1.5" />
        )}
      </div>
    );
  })}
</div>

    </div>
  );
}