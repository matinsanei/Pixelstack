
"use client";

import {
  Plus,
  GitFork,
  Zap,
  Users,
  BookOpen,
  ArrowRight,
  Brain,
  Network,
} from "lucide-react";
import Link from "next/link";


const actions = [
  {
    icon: Plus,
    label: "New Idea",
    description: "Start from scratch",
    href: "/platform/(aidea)/ideas/new",
    gradient: "from-violet-600 to-violet-800",
    border: "border-violet-500/30",
    glow: "shadow-violet-500/20",
    primary: true,
  },
  {
    icon: Brain,
    label: "AI Analysis",
    description: "Analyze your ideas",
    href: "/platform/(aidea)/ideas",
    gradient: "from-blue-600/20 to-blue-800/10",
    border: "border-blue-500/20",
    glow: "shadow-blue-500/10",
    primary: false,
  },
  {
    icon: GitFork,
    label: "Fork Idea",
    description: "Branch & evolve",
    href: "/platform/(aidea)/ideas",
    gradient: "from-emerald-600/20 to-emerald-800/10",
    border: "border-emerald-500/20",
    glow: "",
    primary: false,
  },
  {
    icon: Network,
    label: "Idea Graph",
    description: "Visualize connections",
    href: "/platform/(aidea)/workspace",
    gradient: "from-orange-600/20 to-orange-800/10",
    border: "border-orange-500/20",
    glow: "",
    primary: false,
  },
  {
    icon: Users,
    label: "Collaborate",
    description: "Invite team",
    href: "/platform/(aidea)/community",
    gradient: "from-pink-600/20 to-pink-800/10",
    border: "border-pink-500/20",
    glow: "",
    primary: false,
  },
  {
    icon: BookOpen,
    label: "Knowledge Hub",
    description: "Browse resources",
    href: "/platform/(aidea)/knowledge-hub",
    gradient: "from-cyan-600/20 to-cyan-800/10",
    border: "border-cyan-500/20",
    glow: "",
    primary: false,
  },
];

export function QuickActions() {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">
          Quick Actions
        </h2>
        <Zap className="w-3.5 h-3.5 text-zinc-600" />
      </div>

<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
  {actions.map((action) => {
    const Icon = action.icon;
    return (
      <Link
        key={action.label}
        href={action.href}
        className={`group relative flex flex-col gap-3 p-4 rounded-2xl border transition-all duration-200
        hover:scale-[1.02] hover:shadow-lg
        ${
          action.primary
            ? `bg-gradient-to-br ${action.gradient} ${action.border} shadow-lg ${action.glow}`
            : `bg-zinc-900/60 hover:bg-white/[0.06] ${action.border}`
        }`}
      >
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
            action.primary ? "bg-white/20" : "bg-zinc-800/50"
          }`}
        >
          <Icon
            className={`w-4 h-4 ${
              action.primary ? "text-white" : "text-zinc-300"
            }`}
          />
        </div>

        <div>
          <p
            className={`text-sm font-semibold leading-none ${
              action.primary ? "text-white" : "text-zinc-200"
            }`}
          >
            {action.label}
          </p>
          <p className="text-xs text-zinc-500 mt-1">
            {action.description}
          </p>
        </div>

        <ArrowRight
          className={`w-3 h-3 absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity ${
            action.primary ? "text-white/60" : "text-zinc-500"
          }`}
        />
      </Link>
    );
  })}
</div>

    </div>
  );
}