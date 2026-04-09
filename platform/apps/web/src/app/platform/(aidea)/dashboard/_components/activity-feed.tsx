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

// Define activities using the new color palette
const activities = [
  {
    id: 1,
    type: "fork",
    icon: GitFork,
    color: "text-emerald-400", // Kept similar for vibrancy
    bg: "bg-emerald-500/15", // Slightly adjusted for darker background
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
    color: "text-blue-400", // Kept similar for vibrancy
    bg: "bg-blue-500/15", // Slightly adjusted for darker background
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
    color: "text-yellow-400", // Kept similar for vibrancy
    bg: "bg-yellow-500/15", // Slightly adjusted for darker background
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
    color: "text-violet-400", // Vibrant accent color
    bg: "bg-violet-500/20", // Slightly more opaque accent background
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
    color: "text-pink-400", // Kept similar for vibrancy
    bg: "bg-pink-500/15", // Slightly adjusted for darker background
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
    color: "text-cyan-400", // Kept similar for vibrancy
    bg: "bg-cyan-500/15", // Slightly adjusted for darker background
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
    // Overall container with dark theme background and border
    <div className="h-full rounded-2xl bg-[#141419] border border-[#1f1f26] overflow-hidden"> {/* Changed from zinc-900 to dark grey */}
      
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#1f1f26]/60"> {/* Darker border */}
        <div>
          <h3 className="text-sm font-semibold text-white">Activity Feed</h3>
          <p className="text-xs text-gray-400 mt-0.5"> {/* Changed from zinc-500 to gray-400 */}
            2 unread notifications
          </p>
        </div>
        {/* "View all" button with accent color */}
        <button className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"> {/* Changed from violet to purple */}
          View all
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Feed Items */}
      {/* Changed divide color to match the darker theme */}
      <div className="divide-y divide-[#2a2a33]"> {/* Adjusted divider color */}
        {activities.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              // Hover effect and background for unread items
              className={`flex items-start gap-3 px-5 py-4 hover:bg-[#1a1a20] transition-colors cursor-pointer ${ // Adjusted hover background
                item.unread ? "bg-purple-500/[0.04]" : "" // Using purple for unread highlight
              }`}
            >
              {/* Avatar */}
              <div className="relative flex-shrink-0">
                {/* Avatar background - changed to darker gray */}
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2a2a33] to-[#1e1e24] flex items-center justify-center"> {/* Darker gradient for avatar background */}
                  <span className="text-xs font-bold text-gray-300"> {/* Changed from zinc-300 to gray-300 */}
                    {item.avatar}
                  </span>
                </div>

                {/* Activity type badge */}
                {/* Badge background uses slightly adjusted colors, border matches main theme */}
                <div
                  className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full flex items-center justify-center border border-[#0a0a0f] ${item.bg}`}
                >
                  <Icon className={`w-2.5 h-2.5 ${item.color}`} />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-300 leading-relaxed"> {/* Changed from zinc-300 to gray-300 */}
                  <span className="font-semibold text-white">
                    {item.user}
                  </span>{" "}
                  {item.action}{" "}
                  {/* Target text hover color changed to purple */}
                  <span className="font-medium text-gray-200 hover:text-purple-300 transition-colors truncate"> {/* Changed from zinc-200 to gray-200 and violet to purple */}
                    {item.target}
                  </span>
                </p>
                {/* Time text color changed to lighter gray */}
                <p className="text-xs text-gray-500 mt-0.5">{item.time}</p> {/* Changed from zinc-600 to gray-500 */}
              </div>

              
              {item.unread && (
                <div className="w-1.5 h-1.5 rounded-full bg-purple-500 flex-shrink-0 mt-1.5" /> 
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
