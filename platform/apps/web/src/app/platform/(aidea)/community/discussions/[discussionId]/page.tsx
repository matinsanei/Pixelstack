// community/discussions/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Search, Filter, MessageSquare, TrendingUp, Clock,
  Flame, Pin, CheckCircle, XCircle, Plus, ArrowRight,
} from 'lucide-react';
import { MOCK_DISCUSSIONS, MOCK_SPACES, type Discussion } from '../../_components/types';

// ─── Discussion Card ──────────────────────────────────────────
function DiscussionCard({ discussion }: { discussion: Discussion }) {
  const statusConfig: Record<string, { color: string; icon: React.ReactNode }> = {
    featured: { color: 'bg-amber-500/20 text-amber-400', icon: <Flame size={12} /> },
    pinned: { color: 'bg-violet-500/20 text-violet-400', icon: <Pin size={12} /> },
    open: { color: 'bg-emerald-500/20 text-emerald-400', icon: <MessageSquare size={12} /> },
    closed: { color: 'bg-gray-500/20 text-gray-400', icon: <XCircle size={12} /> },
  };

  const config = statusConfig[discussion.status];

  return (
    <Link
      href={`/community/discussions/${discussion.id}`}
      className="block bg-gray-900 border border-gray-800 rounded-xl p-5 hover:border-violet-500/50 transition-all group"
    >
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        <img
          src={discussion.author.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${discussion.author.name}`}
          alt={discussion.author.name}
          className="w-10 h-10 rounded-full flex-shrink-0"
        />
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1 ${config.color}`}>
              {config.icon}
              {discussion.status}
            </span>
            <span className="text-xs text-gray-500">
              {discussion.space.icon} {discussion.space.name}
            </span>
          </div>
          
          <h3 className="font-semibold text-white group-hover:text-violet-300 transition-colors line-clamp-1">
            {discussion.title}
          </h3>
          
          <p className="text-sm text-gray-400 mt-1 line-clamp-2">
            {discussion.excerpt}
          </p>
        </div>
      </div>

      {/* Tags */}
      {discussion.tags && discussion.tags.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-3">
          {discussion.tags.map(tag => (
            <span key={tag} className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded">
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            👍 {discussion.stats.upvotes}
          </span>
          <span className="flex items-center gap-1">
            💬 {discussion.stats.replies}
          </span>
          <span className="flex items-center gap-1">
            👁 {discussion.stats.views.toLocaleString()}
          </span>
        </div>
        
        <span className="flex items-center gap-1">
          <Clock size={12} />
          {new Date(discussion.lastReplyAt).toLocaleDateString()}
        </span>
      </div>
    </Link>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function DiscussionsPage() {
  const [search, setSearch] = useState('');
  const [filterSpace, setFilterSpace] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'popular' | 'trending'>('recent');

  const filtered = MOCK_DISCUSSIONS.filter(d => {
    const matchSearch = d.title.toLowerCase().includes(search.toLowerCase()) ||
                       d.excerpt.toLowerCase().includes(search.toLowerCase());
    const matchSpace = filterSpace === 'all' || d.space.id === filterSpace;
    const matchStatus = filterStatus === 'all' || d.status === filterStatus;
    return matchSearch && matchSpace && matchStatus;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'recent') {
      return new Date(b.lastReplyAt).getTime() - new Date(a.lastReplyAt).getTime();
    }
    if (sortBy === 'popular') {
      return b.stats.views - a.stats.views;
    }
    return (b.stats.upvotes + b.stats.replies) - (a.stats.upvotes + a.stats.replies);
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare size={20} className="text-violet-400" />
            <h1 className="text-2xl font-bold text-white">Discussions</h1>
          </div>
          <p className="text-gray-400">
            Join conversations and share your thoughts
          </p>
        </div>
        
        <Link
          href="/community/discussions/new"
          className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors flex items-center gap-2"
        >
          <Plus size={18} />
          New Discussion
        </Link>
      </div>

      {/* Controls */}
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Search discussions..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500/50"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={filterSpace}
            onChange={e => setFilterSpace(e.target.value)}
            className="px-4 py-2.5 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white focus:outline-none focus:border-violet-500/50"
          >
            <option value="all">All Spaces</option>
            {MOCK_SPACES.map(space => (
              <option key={space.id} value={space.id}>
                {space.icon} {space.name}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-4 py-2.5 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white focus:outline-none focus:border-violet-500/50"
          >
            <option value="all">All Status</option>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="featured">Featured</option>
            <option value="pinned">Pinned</option>
          </select>

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="px-4 py-2.5 bg-gray-900 border border-gray-800 rounded-lg text-sm text-white focus:outline-none focus:border-violet-500/50"
          >
            <option value="recent">Most Recent</option>
            <option value="popular">Most Popular</option>
            <option value="trending">Trending</option>
          </select>
        </div>
      </div>

      {/* Results */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-400">
          {sorted.length} {sorted.length === 1 ? 'discussion' : 'discussions'} found
        </p>
      </div>

      {/* Discussions List */}
      <div className="grid grid-cols-1 gap-4">
        {sorted.map(discussion => (
          <DiscussionCard key={discussion.id} discussion={discussion} />
        ))}
      </div>

      {/* Empty State */}
      {sorted.length === 0 && (
        <div className="text-center py-16">
          <MessageSquare size={48} className="mx-auto text-gray-700 mb-4" />
          <p className="text-gray-400 mb-2">No discussions found</p>
          <p className="text-sm text-gray-600 mb-4">Try adjusting your search or filters</p>
          <Link
            href="/community/discussions/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors"
          >
            <Plus size={18} />
            Start a Discussion
          </Link>
        </div>
      )}
    </div>
  );
}
