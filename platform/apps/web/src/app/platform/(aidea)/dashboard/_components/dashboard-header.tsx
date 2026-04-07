
"use client";

import { Sparkles, Bell, Settings } from "lucide-react";
import Link from "next/link";

export function DashboardHeader() {
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="flex items-start justify-between">
      {/* Left: Greeting */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-violet-400 tracking-widest uppercase">
            {greeting}
          </span>
          <Sparkles className="w-3.5 h-3.5 text-violet-400" />
        </div>
        <h1 className="text-3xl font-bold text-white tracking-tight">
          Your Idea Universe
        </h1>
        <p className="text-sm text-zinc-500">
          3 ideas need your attention · 2 collaborators waiting
        </p>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* AI Status Badge */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/10 border border-violet-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-pulse" />
          <span className="text-xs font-medium text-violet-300">
            AI Active
          </span>
        </div>

        <Link
          href="/platform/(aidea)/settings"
          className="p-2 rounded-xl bg-zinc-800/50 hover:bg-zinc-700/50 border border-zinc-800 text-zinc-400 hover:text-white transition-all"
        >
          <Settings className="w-4 h-4" />
        </Link>

        <Link
          href="/platform/(aidea)/settings/notifications"
          className="relative p-2 rounded-xl bg-zinc-800/50 hover:bg-zinc-700/50 border border-zinc-800 text-zinc-400 hover:text-white transition-all"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-violet-500" />
        </Link>
      </div>
    </div>
  );
}