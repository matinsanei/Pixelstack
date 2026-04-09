// src/app/(dashboard)/ideas/page.tsx
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Plus, LayoutGrid, List, Lightbulb, Rocket, TrendingUp, Zap } from 'lucide-react';
import { MOCK_IDEAS, type IdeaStatus, type IdeaCategory, type SortOption } from './_components/types';
import { IdeaStats }   from './_components/IdeaStats';
import { IdeaFilters } from './_components/IdeaFilters';
import { IdeaCard }    from './_components/IdeaCard';

type LayoutMode = 'grid' | 'list';

// ── Roadmap Preview ───────────────────────────────────────────
function RoadmapStrip() {
  const planned = MOCK_IDEAS.filter(i => i.roadmapPosition !== null)
    .sort((a, b) => (a.roadmapPosition ?? 99) - (b.roadmapPosition ?? 99))
    .slice(0, 4);

  return (
    <div className="bg-gradient-to-r from-violet-900/20 to-amber-900/10 border border-violet-700/20 rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Rocket size={18} className="text-violet-400" />
          <h2 className="text-sm font-semibold text-white">Upcoming on Roadmap</h2>
        </div>
        <Link href="/ideas?tab=roadmap" className="text-xs text-violet-400 hover:underline">View full roadmap →</Link>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {planned.map((idea, i) => (
          <Link key={idea.id} href={`/ideas/${idea.id}`}>
            <div className="bg-gray-900/60 border border-gray-800 rounded-lg p-3 hover:border-violet-500/40 transition-all group">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-5 h-5 rounded-full bg-violet-500/20 text-violet-400 text-xs font-bold flex items-center justify-center flex-shrink-0">
                  {i + 1}
                </span>
                <span className="text-xs text-gray-500 capitalize">{idea.status.replace('_', ' ')}</span>
              </div>
              <p className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors line-clamp-2">{idea.title}</p>
              <div className="flex items-center gap-1 mt-2 text-xs text-amber-400">
                <TrendingUp size={11} /> {idea.votes} votes
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
export default function IdeasPage() {
  const [layout, setLayout]   = useState<LayoutMode>('grid');
  const [filters, setFilters] = useState({
    search:   '',
    status:   'all' as IdeaStatus | 'all',
    category: 'all' as IdeaCategory | 'all',
    sort:     'newest' as SortOption,
  });

  const filtered = useMemo(() => {
    let list = [...MOCK_IDEAS];

    if (filters.search)
      list = list.filter(i =>
        i.title.toLowerCase().includes(filters.search.toLowerCase()) ||
        i.shortDescription.toLowerCase().includes(filters.search.toLowerCase()),
      );

    if (filters.status !== 'all')
      list = list.filter(i => i.status === filters.status);

    if (filters.category !== 'all')
      list = list.filter(i => i.category === filters.category);

    switch (filters.sort) {
      case 'newest':        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()); break;
      case 'oldest':        list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()); break;
      case 'most_voted':    list.sort((a, b) => b.votes - a.votes);           break;
      case 'trending':      list.sort((a, b) => b.votes * 2 - a.votes * 2);   break;
      case 'most_discussed':list.sort((a, b) => b.commentsCount - a.commentsCount); break;
    }

    return list;
  }, [filters]);

  return (
    <div className="space-y-8">

      {/* Hero */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Lightbulb className="text-amber-400" size={26} />
            Ideas Board
          </h1>
          <p className="text-gray-400 mt-1 text-sm">
            Shape the future of the platform. Submit ideas, vote, and track progress.
          </p>
        </div>
        <Link
          href="/ideas/new"
          className="hidden md:flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white text-sm font-medium transition-all shadow-lg shadow-amber-900/20 flex-shrink-0"
        >
          <Plus size={18} /> Submit Idea
        </Link>
      </div>

      {/* Stats */}
      <IdeaStats />

      {/* Roadmap */}
      <RoadmapStrip />

      {/* Filters + Layout Toggle */}
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <IdeaFilters filters={filters} onChange={setFilters} />
        </div>
        <div className="flex items-center gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 flex-shrink-0 mt-0.5">
          {([['grid', LayoutGrid], ['list', List]] as const).map(([mode, Icon]) => (
            <button
              key={mode}
              onClick={() => setLayout(mode)}
              className={`p-2 rounded-lg transition-all ${
                layout === mode ? 'bg-amber-500/10 text-amber-400' : 'text-gray-600 hover:text-gray-400'
              }`}
            >
              <Icon size={17} />
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      <div>
        <p className="text-xs text-gray-600 mb-4">
          {filtered.length} idea{filtered.length !== 1 ? 's' : ''} found
        </p>

        {filtered.length > 0 ? (
          layout === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map(idea => (
                <IdeaCard key={idea.id} idea={idea} layout="grid" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(idea => (
                <IdeaCard key={idea.id} idea={idea} layout="list" />
              ))}
            </div>
          )
        ) : (
          <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
            <Zap size={40} className="mx-auto text-gray-700 mb-3" />
            <p className="text-gray-300 font-medium mb-1">No ideas found</p>
            <p className="text-gray-500 text-sm mb-5">Try changing your filters or be the first to submit one!</p>
            <Link
              href="/ideas/new"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition-colors"
            >
              <Plus size={16} /> Submit First Idea
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
