
"use client";

import { TrendingUp, Star, GitFork, Eye, ArrowRight, Flame } from "lucide-react";


const trends = [
  {
    rank: 1,
    title: "Distributed AI Mesh Network",
    author: "you",
    tags: ["AI", "Distributed"],
    stars: 142,
    forks: 23,
    views: 1840,
    trend: "+34%",
    hot: true,
  },
  {
    rank: 2,
    title: "Quantum-Inspired Graph Traversal",
    author: "alex.chen",
    tags: ["Quantum", "Graph"],
    stars: 98,
    forks: 11,
    views: 920,
    trend: "+18%",
    hot: false,
  },
  {
    rank: 3,
    title: "Self-Healing Database Clusters",
    author: "sara.k",
    tags: ["Database", "AI"],
    stars: 87,
    forks: 9,
    views: 740,
    trend: "+12%",
    hot: false,
  },
  {
    rank: 4,
    title: "Neural Interface Protocol",
    author: "you",
    tags: ["Neural", "Protocol"],
    stars: 65,
    forks: 7,
    views: 580,
    trend: "+9%",
    hot: false,
  },
  {
    rank: 5,
    title: "Decentralized Identity Graph",
    author: "dev.rahim",
    tags: ["Web3", "Identity"],
    stars: 54,
    forks: 4,
    views: 430,
    trend: "+5%",
    hot: false,
  },
];

const rankColors = [
  "text-yellow-400",
  "text-zinc-300",
  "text-orange-400",
  "text-zinc-500",
  "text-zinc-600",
];

export function TrendingIdeas() {
  return (
    <div className="h-full rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800/60">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-orange-500/10">
            <TrendingUp className="w-3.5 h-3.5 text-orange-400" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Trending Ideas</h3>
            <p className="text-xs text-zinc-500 mt-0.5">Community top picks</p>
          </div>
        </div>
        <button className="flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 transition-colors">
          Explore
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* List */}
      <div className="divide-y divide-white/4">
        {trends.map((idea, i) => (
          <div
            key={idea.rank}
            className="flex items-start gap-3 px-5 py-4 hover:bg-zinc-900/40 transition-colors cursor-pointer group"
          >
            {/* Rank */}
<span
  className={`text-sm font-black w-5 text-center flex-shrink-0 mt-0.5 ${rankColors[i]}`}
>

              {idea.rank}
            </span>

            {/* Content */}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-start gap-2">
                <p className="text-sm font-medium text-zinc-100 group-hover:text-white transition-colors leading-tight flex-1">
                  {idea.title}
                </p>
                {idea.hot && (
                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orange-500/15 border border-orange-500/20 flex-shrink-0">
                    <Flame className="w-2.5 h-2.5 text-orange-400" />
                    <span className="text-xs text-orange-400 font-medium">
                      Hot
                    </span>
                  </div>
                )}
              </div>

              {/* Tags */}
              <div className="flex items-center gap-1.5">
                {idea.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2 py-0.5 rounded-full bg-zinc-800/50 text-zinc-400 border border-zinc-800"
                  >
                    {tag}
                  </span>
                ))}
                <span className="text-xs text-zinc-600">by {idea.author}</span>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1">
                  <Star className="w-3 h-3 text-yellow-500" />
                  <span className="text-xs text-zinc-500">{idea.stars}</span>
                </div>
                <div className="flex items-center gap-1">
                  <GitFork className="w-3 h-3 text-emerald-500" />
                  <span className="text-xs text-zinc-500">{idea.forks}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Eye className="w-3 h-3 text-blue-500" />
                  <span className="text-xs text-zinc-500">{idea.views}</span>
                </div>
                <span className="text-xs text-emerald-400 font-medium ml-auto">
                  {idea.trend}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}