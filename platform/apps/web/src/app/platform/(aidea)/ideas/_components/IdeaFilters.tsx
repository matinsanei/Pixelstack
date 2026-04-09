// src/app/(dashboard)/ideas/_components/IdeaFilters.tsx
'use client';

import { Search, SlidersHorizontal, X } from 'lucide-react';
import { type IdeaStatus, type IdeaCategory, type SortOption, CATEGORY_CONFIG, STATUS_CONFIG } from './types';

interface Filters {
  search: string;
  status: IdeaStatus | 'all';
  category: IdeaCategory | 'all';
  sort: SortOption;
}

interface IdeaFiltersProps {
  filters: Filters;
  onChange: (f: Filters) => void;
}

export function IdeaFilters({ filters, onChange }: IdeaFiltersProps) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });

  const hasActive =
    filters.status !== 'all' ||
    filters.category !== 'all' ||
    filters.search !== '';

  return (
    <div className="space-y-3">
      {/* Search + Sort row */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={filters.search}
            onChange={e => set({ search: e.target.value })}
            placeholder="Search ideas..."
            className="w-full bg-[#141419] border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-purple-500/50 transition-colors"
          />
          {filters.search && (
            <button onClick={() => set({ search: '' })} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 bg-[#141419] border border-white/10 rounded-xl px-3">
          <SlidersHorizontal size={15} className="text-gray-500 flex-shrink-0" />
          <select
            value={filters.sort}
            onChange={e => set({ sort: e.target.value as SortOption })}
            className="bg-transparent text-sm text-gray-300 focus:outline-none py-2.5 cursor-pointer"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="most_voted">Most Voted</option>
            <option value="trending">Trending</option>
            <option value="most_discussed">Most Discussed</option>
          </select>
        </div>
      </div>

      {/* Status + Category chips */}
      <div className="flex gap-2 flex-wrap">
        {/* Status */}
        <div className="flex gap-1.5 flex-wrap">
          {(['all', 'pending', 'under_review', 'approved', 'implemented', 'rejected'] as const).map(s => (
            <button
              key={s}
              onClick={() => set({ status: s })}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
                filters.status === s
                  ? s === 'all'
                    ? 'border-purple-400 bg-purple-600/20 text-purple-300'
                    : `${STATUS_CONFIG[s as IdeaStatus]?.border} ${STATUS_CONFIG[s as IdeaStatus]?.bg} ${STATUS_CONFIG[s as IdeaStatus]?.color}`
                  : 'border-white/10 text-gray-500 hover:border-gray-700 hover:text-gray-400'
              }`}
            >
              {s === 'all' ? 'All Status' : STATUS_CONFIG[s as IdeaStatus]?.label}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div className="flex gap-1.5 flex-wrap">
        <button
          onClick={() => set({ category: 'all' })}
          className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
            filters.category === 'all'
              ? 'border-purple-400 bg-purple-600/20 text-purple-300'
              : 'border-white/10 text-gray-500 hover:border-gray-700'
          }`}
        >
          All Categories
        </button>
        {(Object.keys(CATEGORY_CONFIG) as IdeaCategory[]).map(cat => (
          <button
            key={cat}
            onClick={() => set({ category: cat })}
            className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
              filters.category === cat
                ? 'border-purple-400 bg-purple-600/20 text-purple-300'
                : 'border-white/10 text-gray-500 hover:border-gray-700'
            }`}
          >
            {CATEGORY_CONFIG[cat].icon} {CATEGORY_CONFIG[cat].label}
          </button>
        ))}
      </div>

      {hasActive && (
        <button
          onClick={() => onChange({ search: '', status: 'all', category: 'all', sort: 'newest' })}
          className="text-xs text-gray-500 hover:text-white flex items-center gap-1 transition-colors"
        >
          <X size={12} /> Clear all filters
        </button>
      )}
    </div>
  );
}
