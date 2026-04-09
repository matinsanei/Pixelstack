'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Lightbulb, ThumbsUp, MessageSquare, Clock,
  CheckCircle, XCircle, Search, Plus, TrendingUp,
  Filter, SlidersHorizontal, Hammer
} from 'lucide-react';

import { MOCK_IDEAS, Idea, IdeaStatus, VoteType } from '../_components/types';

// --- پالت رنگ‌های استخراج شده از SettingsLayout ---
const STATUS_CONFIG: Record<IdeaStatus, {
  label: string;
  color: string;
  icon: any;
}> = {
  draft: {
    label: 'Draft',
    color: 'bg-gray-800 text-gray-500',
    icon: Clock,
  },
  submitted: {
    label: 'Submitted',
    color: 'bg-blue-600/20 text-blue-400',
    icon: Clock,
  },
  under_review: {
    label: 'Under Review',
    color: 'bg-amber-500/20 text-amber-400',
    icon: Clock,
  },
  approved: {
    label: 'Approved',
    color: 'bg-emerald-500/20 text-emerald-400',
    icon: CheckCircle,
  },
  rejected: {
    label: 'Rejected',
    color: 'bg-red-500/20 text-red-400',
    icon: XCircle,
  },
  implemented: {
    label: 'Implemented',
    color: 'bg-purple-600/20 text-purple-400',
    icon: Hammer,
  },
};

function IdeaCard({ idea }: { idea: Idea }) {
  const [votes, setVotes] = useState(idea.votes);

  const toggleVote = () => {
    setVotes(prev => {
      const isUp = prev.userVote === 'upvote';
      return {
        ...prev,
        up: isUp ? prev.up - 1 : prev.up + 1,
        userVote: isUp ? undefined : 'upvote',
      };
    });
  };

  const cfg = STATUS_CONFIG[idea.status];
  const StatusIcon = cfg.icon;

  return (
    <div className="group bg-[#141419] border border-white/10 hover:border-purple-500/30 rounded-xl p-5 transition-all duration-200">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${cfg.color}`}>
            <StatusIcon size={12} />
            {cfg.label}
          </span>

          <span className="text-xs bg-white/5 text-gray-400 px-2 py-1 rounded">
            {idea.category}
          </span>
        </div>

        <button
          onClick={toggleVote}
          className={`flex flex-col items-center gap-0.5 px-3 py-2 rounded-lg border text-xs font-bold transition-all 
            ${votes.userVote === 'upvote'
              ? 'border-purple-500 bg-purple-600/10 text-purple-300' 
              : 'border-white/10 text-gray-400 hover:border-purple-500/50 hover:text-purple-300'
            }`}
        >
          <ThumbsUp size={14} />
          {votes.up}
        </button>
      </div>

      <Link href={`/community/ideas/${idea.id}`}>
        <h3 className="font-semibold text-white group-hover:text-purple-300 transition-colors mb-2 leading-snug">
          {idea.title}
        </h3>
      </Link>

      <p className="text-sm text-gray-400 line-clamp-2 mb-4">
        {idea.description}
      </p>

      {idea.tags?.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {idea.tags.map(tag => (
            <span key={tag} className="text-xs bg-white/5 text-gray-500 px-2 py-0.5 rounded">
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-white/10">
        <div className="flex items-center gap-2">
          <img
            src={idea.author.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${idea.author.name}`}
            alt={idea.author.name}
            className="w-6 h-6 rounded-full"
          />
          <span className="text-xs text-gray-500">{idea.author.name}</span>
        </div>

        <div className="flex items-center gap-3 text-xs text-gray-600">
          <span className="flex items-center gap-1">
            <MessageSquare size={12} /> {idea.commentCount}
          </span>
          <span className="flex items-center gap-1">
            <Clock size={12} />
            {new Date(idea.createdAt).toLocaleDateString('en-US', {
              month: 'short', day: 'numeric'
            })}
          </span>
        </div>
      </div>
    </div>
  );
}

function StatsBar() {
  const total = MOCK_IDEAS.length;
  const approved = MOCK_IDEAS.filter(i => i.status === 'approved').length;
  const underReview = MOCK_IDEAS.filter(i => i.status === 'under_review').length;
  const totalVotes = MOCK_IDEAS.reduce((acc, i) => acc + i.votes.up, 0);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {[
        { label: 'Total Ideas', value: total, color: 'text-purple-300' },
        { label: 'Approved', value: approved, color: 'text-emerald-400' },
        { label: 'Under Review', value: underReview, color: 'text-amber-400' },
        { label: 'Total Upvotes', value: totalVotes, color: 'text-blue-400' },
      ].map(box => (
        <div key={box.label} className="bg-[#141419] border border-white/10 rounded-xl p-4 text-center">
          <p className={`text-2xl font-bold ${box.color}`}>{box.value.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-1">{box.label}</p>
        </div>
      ))}
    </div>
  );
}

type SortOption = 'recent' | 'popular' | 'voted';

const STATUS_TABS: { key: IdeaStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All Ideas' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'approved', label: 'Approved' },
  { key: 'implemented', label: 'Implemented' },
  { key: 'rejected', label: 'Rejected' },
];

export default function IdeasPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<IdeaStatus | 'all'>('all');
  const [sort, setSort] = useState<SortOption>('recent');
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    let list = [...MOCK_IDEAS];

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(i =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.tags?.some(t => t.toLowerCase().includes(q))
      );
    }

    if (status !== 'all') {
      list = list.filter(i => i.status === status);
    }

    switch (sort) {
      case 'popular':
        list.sort((a, b) => b.commentCount - a.commentCount);
        break;
      case 'voted':
        list.sort((a, b) => b.votes.up - a.votes.up);
        break;
      default:
        list.sort((a, b) => 
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
    }

    return list;
  }, [search, status, sort]);

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8 bg-[#0c0c0e]"> 

      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-purple-600/20 rounded-lg">
              <Lightbulb size={22} className="text-purple-300" />
            </div>
            <h1 className="text-3xl font-bold text-white">Ideas</h1>
          </div>
          <p className="text-gray-400 max-w-xl">
            Share your ideas, vote on others, and help shape the future of the platform.
          </p>
        </div>

        <Link
          href="/community/ideas/new"
          className="flex-shrink-0 flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium"
        >
          <Plus size={16} /> Submit Idea
        </Link>
      </div>

      <StatsBar />

      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search ideas..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#141419] border border-white/10 rounded-xl text-sm text-white placeholder-gray-600 focus:border-purple-500/50 outline-none"
            />
          </div>

          <button
            onClick={() => setShowFilters(v => !v)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm transition-all ${
              showFilters
                ? 'border-purple-500 bg-purple-600/10 text-purple-300'
                : 'border-white/10 text-gray-400 hover:border-white/20'
            }`}
          >
            <SlidersHorizontal size={16} /> Filters
          </button>
        </div>

        {showFilters && (
          <div className="flex items-center gap-3 p-4 bg-[#141419] border border-white/10 rounded-xl flex-wrap">
            <div className="flex items-center gap-2">
              <Filter size={14} className="text-gray-500" />
              <span className="text-xs text-gray-500 font-medium">Sort by:</span>
            </div>

            {(['recent', 'popular', 'voted'] as SortOption[]).map(s => (
              <button
                key={s}
                onClick={() => setSort(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  sort === s
                    ? 'bg-purple-600/20 text-purple-300'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                {s === 'voted'
                  ? '🔥 Most Voted'
                  : s === 'popular'
                    ? '💬 Most Discussed'
                    : '🕐 Recent'}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1 bg-[#141419] border border-white/10 rounded-xl p-1 flex-wrap">
          {STATUS_TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setStatus(tab.key)}
              className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-sm font-medium transition-all ${
                status === tab.key
                  ? 'bg-white/5 text-white' 
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {filtered.length} {filtered.length === 1 ? 'idea' : 'ideas'} found
        </p>

        {sort === 'voted' && (
          <span className="flex items-center gap-1 text-xs text-purple-300">
            <TrendingUp size={13} /> Sorted by votes
          </span>
        )}
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(idea => (
            <IdeaCard key={idea.id} idea={idea} />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-[#141419] border border-white/10 rounded-xl">
          <Lightbulb size={48} className="mx-auto text-gray-800 mb-4" />
          <p className="text-gray-400 font-medium">No ideas found</p>
          <p className="text-sm text-gray-600 mt-1">
            Try adjusting your filters or be the first to submit one
          </p>
        </div>
      )}
    </div>
  );
}
