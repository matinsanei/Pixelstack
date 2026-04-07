
"use client";

import { Clock, ChevronRight } from "lucide-react";

const recents = [
  { label: "Edited Neural Interface Protocol", time: "2h ago", href: "#" },
  { label: "Ran AI analysis", time: "3h ago", href: "#" },
  { label: "Joined AI Research Lab", time: "5h ago", href: "#" },
  { label: "Forked Quantum Graph idea", time: "1d ago", href: "#" },
  { label: "Published Mesh Network v2", time: "2d ago", href: "#" },
];

export function RecentActions() {
  return (
    <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3.5 border-b border-zinc-800/60">
        <Clock className="w-3.5 h-3.5 text-zinc-400" />
        <span className="text-sm font-semibold text-white">Recent</span>
      </div>

      {/* Items */}
      <div className="divide-y divide-white/4">
        {recents.map((item, i) => (
          <button
            key={i}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-zinc-900/60 transition-colors group text-left"
          >
            <div className="w-1.5 h-1.5 rounded-full bg-zinc-700 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs text-zinc-300 group-hover:text-white transition-colors truncate">
                {item.label}
              </p>
              <p className="text-xs text-zinc-600 mt-0.5">{item.time}</p>
            </div>
            <ChevronRight className="w-3 h-3 text-zinc-700 group-hover:text-zinc-500 transition-colors flex-shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}