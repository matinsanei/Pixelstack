// app/(platform)/platform/knowledge-hub/trends/page.tsx
'use client';

import { useState, useMemo } from 'react';
import {
  Search,
  TrendingUp,
  TrendingDown,
  Minus,
  Filter,
  ChevronDown,
  X,
  Flame,
  Activity,
} from 'lucide-react';
import { mockTrends } from '../_components/types';
import { TrendCard } from '../_components/trend-card';

type MomentumFilter = 'All' | 'Rising' | 'Stable' | 'Declining';
type SortOption = 'momentum' | 'mentions' | 'recent' | 'alphabetical';

// Categories for filter
const CATEGORIES = [
  'All',
  'Technology',
  'Business',
  'Design',
  'Research',
  'Sustainability',
  'Health',
  'Education',
];

// FilterChip Component
function FilterChip({
  label,
  active,
  onClick,
  icon: Icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon?: React.ElementType;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
        active
          ? 'bg-purple-600 text-white shadow-md'
          : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-purple-400 hover:text-purple-600'
      }`}
    >
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {label}
    </button>
  );
}

// Active Filter Badge
function ActiveFilterBadge({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5 bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 px-3 py-1.5 rounded-full text-xs font-medium">
      <span>{label}</span>
      <button
        onClick={onRemove}
        className="hover:bg-purple-200 dark:hover:bg-purple-800 rounded-full p-0.5 transition-colors"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

// Stats Card
function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-center gap-4">
      <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">{value}</p>
        <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      </div>
    </div>
  );
}

// MAIN PAGE
export default function TrendsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedMomentum, setSelectedMomentum] = useState<MomentumFilter>('All');
  const [sortBy, setSortBy] = useState<SortOption>('momentum');
  const [showFilters, setShowFilters] = useState(false);

  // FILTER + SEARCH + SORT
  const filteredTrends = useMemo(() => {
    let result = [...mockTrends];

    // SEARCH — Trend does not have title, so use name
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q)),
      );
    }

    // CATEGORY FILTER
    if (selectedCategory !== 'All') {
      result = result.filter((t) => t.category === selectedCategory);
    }

    // MOMENTUM FILTER
    if (selectedMomentum !== 'All') {
      result = result.filter((t) => t.momentum === selectedMomentum);
    }

    // SORTING
    switch (sortBy) {
      case 'momentum': {
        const momentumOrder = { Rising: 3, Stable: 2, Declining: 1 };
        result.sort(
          (a, b) => momentumOrder[b.momentum] - momentumOrder[a.momentum],
        );
        break;
      }

      case 'mentions':
        result.sort(
          (a, b) =>
            ((b as any).mentions || 0) - ((a as any).mentions || 0),
        );
        break;

      case 'recent':
        result.sort(
          (a, b) =>
            new Date((b as any).lastUpdated || 0).getTime() -
            new Date((a as any).lastUpdated || 0).getTime(),
        );
        break;

      case 'alphabetical':
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }

    return result;
  }, [searchQuery, selectedCategory, selectedMomentum, sortBy]);

  // STATS BOXES
  const stats = useMemo(() => {
    const rising = mockTrends.filter((t) => t.momentum === 'Rising').length;
    const stable = mockTrends.filter((t) => t.momentum === 'Stable').length;
    const declining = mockTrends.filter((t) => t.momentum === 'Declining').length;

    // mentions may not exist → safe cast
    const totalMentions = mockTrends.reduce(
      (sum, t) => sum + ((t as any).mentions || 0),
      0,
    );

    return { rising, stable, declining, totalMentions };
  }, []);

  // ACTIVE FILTER COUNT
  const activeFiltersCount = [
    selectedCategory !== 'All',
    selectedMomentum !== 'All',
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    setSelectedCategory('All');
    setSelectedMomentum('All');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <Flame className="w-6 h-6 text-orange-500" />
            Trends
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {filteredTrends.length} trend{filteredTrends.length !== 1 ? 's' : ''} tracked
          </p>
        </div>

        {/* SORT DROPDOWN */}
        <div className="relative">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="appearance-none bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2 pr-10 text-sm font-medium text-gray-700 dark:text-gray-300 hover:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
          >
            <option value="momentum">By Momentum</option>
            <option value="mentions">Most Mentions</option>
            <option value="recent">Recently Updated</option>
            <option value="alphabetical">A-Z</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500 pointer-events-none" />
        </div>
      </div>

      {/* STAT CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Rising" value={stats.rising} color="bg-green-500" />
        <StatCard icon={Minus} label="Stable" value={stats.stable} color="bg-blue-500" />
        <StatCard icon={TrendingDown} label="Declining" value={stats.declining} color="bg-orange-500" />
        <StatCard
          icon={Activity}
          label="Total Mentions"
          value={stats.totalMentions.toLocaleString()}
          color="bg-purple-500"
        />
      </div>

      {/* SEARCH INPUT */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
        <input
          type="text"
          placeholder="Search trends, tags, topics..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 dark:text-gray-100"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* FILTER TOGGLE */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-purple-600 transition-colors"
        >
          <Filter className="w-4 h-4" />
          Filters
          {activeFiltersCount > 0 && (
            <span className="bg-purple-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">
              {activeFiltersCount}
            </span>
          )}
        </button>

        {activeFiltersCount > 0 && (
          <button
            onClick={clearAllFilters}
            className="text-sm text-purple-600 hover:text-purple-700 font-medium"
          >
            Clear All
          </button>
        )}
      </div>

      {/* ACTIVE FILTER BADGES */}
      {activeFiltersCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedCategory !== 'All' && (
            <ActiveFilterBadge label={`Category: ${selectedCategory}`} onRemove={() => setSelectedCategory('All')} />
          )}
          {selectedMomentum !== 'All' && (
            <ActiveFilterBadge label={`Momentum: ${selectedMomentum}`} onRemove={() => setSelectedMomentum('All')} />
          )}
        </div>
      )}

      {/* FILTERS PANEL */}
      {showFilters && (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-6">
          
          {/* CATEGORY */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Category
            </h3>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <FilterChip
                  key={cat}
                  label={cat}
                  active={selectedCategory === cat}
                  onClick={() => setSelectedCategory(cat)}
                />
              ))}
            </div>
          </div>

          {/* MOMENTUM */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Momentum</h3>
            <div className="flex flex-wrap gap-2">
              <FilterChip label="All" active={selectedMomentum === 'All'} onClick={() => setSelectedMomentum('All')} />
              <FilterChip label="Rising" active={selectedMomentum === 'Rising'} onClick={() => setSelectedMomentum('Rising')} icon={TrendingUp} />
              <FilterChip label="Stable" active={selectedMomentum === 'Stable'} onClick={() => setSelectedMomentum('Stable')} icon={Minus} />
              <FilterChip label="Declining" active={selectedMomentum === 'Declining'} onClick={() => setSelectedMomentum('Declining')} icon={TrendingDown} />
            </div>
          </div>

        </div>
      )}

      {/* RESULTS */}
      {filteredTrends.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
            <Flame className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">No trends found</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Try adjusting your filters or search query</p>
          <button
            onClick={clearAllFilters}
            className="bg-purple-600 text-white text-sm font-semibold px-6 py-2.5 rounded-xl hover:bg-purple-700 transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTrends.map((trend) => (
            <TrendCard key={trend.id} trend={trend} />
          ))}
        </div>
      )}

      {/* LOAD MORE */}
      {filteredTrends.length > 0 && (
        <div className="text-center pt-8">
          <button className="bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-semibold px-8 py-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-purple-400 hover:text-purple-600 transition-all">
            Load More Trends
          </button>
        </div>
      )}
    </div>
  );
}
