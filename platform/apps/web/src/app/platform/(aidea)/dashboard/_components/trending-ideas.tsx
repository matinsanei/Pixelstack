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

// رنگ‌های رنکینگ برای تم تیره
const rankColors = [
  "text-yellow-400", // برای رتبه 1
  "text-gray-300",    // برای رتبه 2
  "text-orange-400",  // برای رتبه 3
  "text-gray-500",    // برای رتبه 4
  "text-gray-600",    // برای رتبه 5
];

export function TrendingIdeas() {
  return (
    // پس‌زمینه اصلی کامپوننت، با گوشه‌های گرد و حاشیه تیره
    <div className="h-full rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
      {/* Header Section */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-500/20"> {/* تغییر رنگ پس‌زمینه آیکون */}
            <TrendingUp className="w-3.5 h-3.5 text-purple-400" /> {/* تغییر رنگ آیکون */}
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Trending Ideas</h3>
            <p className="text-xs text-gray-500 mt-0.5">Community top picks</p> {/* تغییر رنگ متن */}
          </div>
        </div>
        <button className="flex items-center gap-1 text-xs text-purple-400 hover:text-purple-300 transition-colors"> {/* تغییر رنگ متن و هاور */}
          Explore
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* List Section */}
      {/* حاشیه بین آیتم‌ها تغییر کرد تا با تم تیره هماهنگ بشه */}
      <div className="divide-y divide-white/5"> 
        {trends.map((idea, i) => (
          <div
            key={idea.rank}
            // هاور شدن آیتم‌ها با پس‌زمینه تیره‌تر
            className="flex items-start gap-3 px-5 py-4 hover:bg-zinc-900/40 transition-colors cursor-pointer group"
          >
            {/* Rank Number */}
            <span
              className={`text-sm font-black w-5 text-center flex-shrink-0 mt-0.5 ${rankColors[i]}`}
            >
              {idea.rank}
            </span>

            {/* Content */}
            <div className="flex-1 min-w-0 space-y-2">
              {/* Title and Hot badge */}
              <div className="flex items-start gap-2">
                <p className="text-sm font-medium text-zinc-100 group-hover:text-white transition-colors leading-tight flex-1">
                  {idea.title}
                </p>
                {idea.hot && (
                  // تغییر رنگ پس‌زمینه و متن Hot badge
                  <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-500/15 border border-purple-500/20 flex-shrink-0">
                    <Flame className="w-2.5 h-2.5 text-purple-400" /> {/* تغییر رنگ آیکون Flame */}
                    <span className="text-xs text-purple-400 font-medium">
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
                    // تغییر رنگ پس‌زمینه و متن تگ‌ها
                    className="text-xs px-2 py-0.5 rounded-full bg-zinc-800/50 text-gray-400 border border-zinc-700"
                  >
                    {tag}
                  </span>
                ))}
                {/* تغییر رنگ متن نام نویسنده */}
                <span className="text-xs text-gray-500">by {idea.author}</span>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-3">
                {/* تغییر رنگ آیکون‌ها و متن آمار */}
                <div className="flex items-center gap-1">
                  <Star className="w-3 h-3 text-yellow-400" /> {/* تغییر رنگ آیکون Star */}
                  <span className="text-xs text-gray-500">{idea.stars}</span> {/* تغییر رنگ متن */}
                </div>
                <div className="flex items-center gap-1">
                  <GitFork className="w-3 h-3 text-emerald-400" /> {/* تغییر رنگ آیکون GitFork */}
                  <span className="text-xs text-gray-500">{idea.forks}</span> {/* تغییر رنگ متن */}
                </div>
                <div className="flex items-center gap-1">
                  <Eye className="w-3 h-3 text-blue-400" /> {/* تغییر رنگ آیکون Eye */}
                  <span className="text-xs text-gray-500">{idea.views}</span> {/* تغییر رنگ متن */}
                </div>
                {/* تغییر رنگ متن درصد ترند */}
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
