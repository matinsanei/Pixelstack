
"use client";

import { TrendingUp, TrendingDown, Minus } from "lucide-react";


const stats = [
  {
    label: "Total Ideas",
    value: "24",
    change: "+3",
    trend: "up",
    sub: "this week",
    color: "text-violet-400",
    bg: "bg-violet-500/10",
  },
  {
    label: "Reputation Score",
    value: "1,847",
    change: "+124",
    trend: "up",
    sub: "this month",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
  },
  {
    label: "Collaborators",
    value: "12",
    change: "+2",
    trend: "up",
    sub: "active",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
  },
  {
    label: "Idea Views",
    value: "3.2K",
    change: "-8%",
    trend: "down",
    sub: "vs last week",
    color: "text-orange-400",
    bg: "bg-orange-500/10",
  },
  {
    label: "Forks",
    value: "7",
    change: "0",
    trend: "neutral",
    sub: "this week",
    color: "text-pink-400",
    bg: "bg-pink-500/10",
  },
  {
    label: "AI Analyses",
    value: "18",
    change: "+5",
    trend: "up",
    sub: "this month",
    color: "text-cyan-400",
    bg: "bg-cyan-500/10",
  },
];

const TrendIcon = ({ trend }: { trend: string }) => {
  if (trend === "up") return <TrendingUp className="w-3 h-3 text-emerald-400" />;
  if (trend === "down") return <TrendingDown className="w-3 h-3 text-red-400" />;
  return <Minus className="w-3 h-3 text-zinc-500" />;
};

export function StatsOverview() {
  return (
    <div className="space-y-3">
      <h2 className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">
        Overview
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat) => (
<div
  key={stat.label}
  className="relative p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 hover:bg-zinc-900/80 transition-all group"
>
  {/* Top row */}
  <div className="flex items-center justify-between mb-3">
    <span className="text-xs text-zinc-500">{stat.label}</span>
    <div className={`p-1 rounded-lg ${stat.bg}`}>
      <TrendIcon trend={stat.trend} />
    </div>
  </div>

  {/* Value */}
  <p className={`text-2xl font-bold tracking-tight ${stat.color}`}>
    {stat.value}
  </p>

  {/* Change */}
  <div className="flex items-center gap-1 mt-1">
    <span
      className={`text-xs font-medium ${
        stat.trend === "up"
          ? "text-emerald-400"
          : stat.trend === "down"
          ? "text-red-400"
          : "text-zinc-500"
      }`}
    >
      {stat.change}
    </span>
    <span className="text-xs text-zinc-600">{stat.sub}</span>
  </div>
</div>

        ))}
      </div>
    </div>
  );
}