// profile/[username]/ideas/page.tsx
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, ThumbsUp, MessageSquare, Lightbulb, Sparkles } from 'lucide-react';
import { MOCK_IDEAS } from '../_data/mock';
import { IdeaStatusBadge } from '../_components/IdeaStatusBadge';
import type { IdeaItem } from '../_components/types';

const STATUS_FILTERS = ['all', 'pending', 'approved', 'rejected', 'in_progress', 'shipped'] as const;
type StatusFilter = typeof STATUS_FILTERS[number];

const SORT_OPTIONS = [
  { value: 'recent', label: 'Most Recent' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'voted', label: 'Most Voted' },
];

function IdeaCard({ idea }: { idea: IdeaItem }) {
  const [voted, setVoted] = useState(idea.hasVoted);
  const [votes, setVotes] = useState(idea.votes);

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-3 hover:border-gray-700 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <IdeaStatusBadge status={idea.status} />
            <span className="text-xs text-gray-600 bg-gray-800 px-2 py-0.5 rounded">
              {idea.category}
            </span>
          </div>
          <Link href={`/community/ideas/${idea.id}`}>
            <h3 className="text-sm font-semibold text-white hover:text-violet-300 transition-colors leading-snug">
              {idea.title}
            </h3>
          </Link>
          <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
            {idea.description}
          </p>
        </div>
      </div>

      {/* AI Score */}
      {idea.aiScore !== undefined && (
        <div className="flex items-start gap-2 bg-violet-500/5 border border-violet-500/15 rounded-lg p-3">
          <Sparkles size={14} className="text-violet-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium text-violet-300 mb-0.5">
              AI Score: {idea.aiScore}/100
            </p>
            <p className="text-xs text-gray-500 leading-relaxed">{idea.aiSummary}</p>
          </div>
        </div>
      )}

      {/* Tags */}
      {idea.tags.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {idea.tags.map(tag => (
            <span key={tag} className="text-xs bg-gray-800 text-gray-500 px-2 py-0.5 rounded">
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-gray-800">
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              setVoted(v => !v);
              setVotes(v => voted ? v - 1 : v + 1);
            }}
            className={`flex items-center gap-1.5 text-xs font-medium transition-colors ${
              voted ? 'text-amber-400' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <ThumbsUp size={13} /> {votes}
          </button>
          <span className="flex items-center gap-1.5 text-xs text-gray-600">
            <MessageSquare size={13} /> {idea.comments}
          </span>
        </div>
        <span className="text-xs text-gray-600">
          {new Date(idea.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
      </div>
    </div>
  );
}

export default function ProfileIdeasPage() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState('recent');

  const filtered = useMemo(() => {
    let list = [...MOCK_IDEAS];

    if (query) {
      const q = query.toLowerCase();
      list = list.filter(i =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q)
      );
    }

    if (status !== 'all') list = list.filter(i => i.status === status);

    list.sort((a, b) => {
      if (sort === 'recent') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sort === 'popular') return b.comments - a.comments;
      if (sort === 'voted') return b.votes - a.votes;
      return 0;
    });

    return list;
  }, [query, status, sort]);

  return (
    <div className="pb-12 space-y-6">

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Ideas</h2>
          <p className="text-sm text-gray-500">{MOCK_IDEAS.length} ideas submitted</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search ideas..."
              className="w-full pl-9 pr-4 py-2.5 bg-gray-900 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50 transition-colors"
            />
          </div>
          <select
            value={sort}
            onChange={e => setSort(e.target.value)}
            className="px-3 py-2 bg-gray-900 border border-gray-800 rounded-xl text-sm text-gray-300 focus:outline-none focus:border-violet-500/50"
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        {/* Status tabs */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {STATUS_FILTERS.map(s => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border capitalize transition-colors ${
                status === s
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-gray-800 text-gray-400 hover:border-gray-600'
              }`}
            >
              {s === 'in_progress' ? 'In Progress' : s}
            </button>
          ))}
        </div>
      </div>

      {/* Cards */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(i => <IdeaCard key={i.id} idea={i} />)}
        </div>
      ) : (
        <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
          <Lightbulb size={40} className="mx-auto text-gray-700 mb-3" />
          <p className="text-gray-400 text-sm">No ideas found</p>
        </div>
      )}
    </div>
  );
}
