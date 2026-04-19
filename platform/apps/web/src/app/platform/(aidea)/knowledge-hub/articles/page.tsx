// app/(platform)/platform/knowledge-hub/articles/page.tsx
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Search,
  SlidersHorizontal,
  BookOpen,
  TrendingUp,
  Clock,
  Eye,
  Heart,
  Bookmark,
  ChevronDown,
  X,
  Filter,
} from 'lucide-react';
import { mockArticles } from '../_components/types';
import { ArticleCard } from '../_components/article-card';

// ─────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────
type SortOption = 'recent' | 'popular' | 'trending' | 'oldest';
type LevelFilter = 'All' | 'Beginner' | 'Intermediate' | 'Advanced';

const CATEGORIES = [
  'All',
  'AI & Machine Learning',
  'Blockchain & Web3',
  'IoT & Hardware',
  'Cloud & DevOps',
  'Product Design',
  'Business Strategy',
  'Research & Innovation',
  'Sustainability',
  'HealthTech',
];

// ─────────────────────────────────────────────
// Sub-component: Filter Chip
// ─────────────────────────────────────────────
function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
        active
          ? 'bg-purple-600 text-white shadow-md'
          : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:border-purple-400 hover:text-purple-600'
      }`}
    >
      {label}
    </button>
  );
}

// ─────────────────────────────────────────────
// Sub-component: Active Filter Badge
// ─────────────────────────────────────────────
function ActiveFilterBadge({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-1.5 bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 px-3 py-1.5 rounded-full text-xs font-medium">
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

// ─────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────
export default function ArticlesPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedLevel, setSelectedLevel] = useState<LevelFilter>('All');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [showFilters, setShowFilters] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(false);

  const filteredArticles = useMemo(() => {
    let result = [...mockArticles];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||

          a.author.name.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    if (selectedCategory !== 'All') {
      result = result.filter((a) => a.category === selectedCategory);
    }

    if (selectedLevel !== 'All') {
      result = result.filter((a) => a.level === selectedLevel);
    }

    if (featuredOnly) {
      result = result.filter((a) => a.featured);
    }

    switch (sortBy) {
      case 'recent':
        result.sort(
          (a, b) =>
            new Date(b.publishedAt).getTime() -
            new Date(a.publishedAt).getTime()
        );
        break;
      case 'popular':
        result.sort((a, b) => b.stats.views - a.stats.views);
        break;
      case 'trending':
        result.sort((a, b) => b.stats.likes - a.stats.likes);
        break;
      case 'oldest':
        result.sort(
          (a, b) =>
            new Date(a.publishedAt).getTime() -
            new Date(b.publishedAt).getTime()
        );
        break;
    }

    return result;
  }, [searchQuery, selectedCategory, selectedLevel, sortBy, featuredOnly]);

  const activeFiltersCount = [
    selectedCategory !== 'All',
    selectedLevel !== 'All',
    featuredOnly,
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    setSelectedCategory('All');
    setSelectedLevel('All');
    setFeaturedOnly(false);
    setSearchQuery('');
  };

  return (
    <div className="space-y-6 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-purple-600" />
            Articles
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {filteredArticles.length} article
            {filteredArticles.length !== 1 ? 's' : ''} found
          </p>
        </div>

        <div className="relative">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="appearance-none bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-2 pr-10 text-sm font-medium text-gray-700 dark:text-gray-200 hover:border-purple-400 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
          >
            <option value="recent">Most Recent</option>
            <option value="popular">Most Popular</option>
            <option value="trending">Trending</option>
            <option value="oldest">Oldest First</option>
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Search articles, authors, tags..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900 dark:text-gray-100"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-purple-600 transition-colors"
        >
          <SlidersHorizontal className="w-4 h-4" />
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

      {activeFiltersCount > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedCategory !== 'All' && (
            <ActiveFilterBadge
              label={`Category: ${selectedCategory}`}
              onRemove={() => setSelectedCategory('All')}
            />
          )}
          {selectedLevel !== 'All' && (
            <ActiveFilterBadge
              label={`Level: ${selectedLevel}`}
              onRemove={() => setSelectedLevel('All')}
            />
          )}
          {featuredOnly && (
            <ActiveFilterBadge
              label="Featured Only"
              onRemove={() => setFeaturedOnly(false)}
            />
          )}
        </div>
      )}

      {showFilters && (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 space-y-6">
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

          <div>
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">
              Difficulty Level
            </h3>
            <div className="flex flex-wrap gap-2">
              {(['All', 'Beginner', 'Intermediate', 'Advanced'] as LevelFilter[]).map(
                (level) => (
                  <FilterChip
                    key={level}
                    label={level}
                    active={selectedLevel === level}
                    onClick={() => setSelectedLevel(level)}
                  />
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="featured-only"
              checked={featuredOnly}
              onChange={(e) => setFeaturedOnly(e.target.checked)}
              className="w-4 h-4 text-purple-600 border-gray-300 dark:border-gray-600 rounded focus:ring-purple-500"
            />
            <label
              htmlFor="featured-only"
              className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
            >
              Show Featured Articles Only
            </label>
          </div>
        </div>
      )}

      {filteredArticles.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-8 h-8 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold">No articles found</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            Try adjusting your filters or search query
          </p>
          <button
            onClick={clearAllFilters}
            className="bg-purple-600 text-white text-sm font-semibold px-6 py-2.5 rounded-xl hover:bg-purple-700 transition-colors"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredArticles.map((article) => (
            <ArticleCard key={article.id} article={article} variant="default" />
          ))}
        </div>
      )}

      {filteredArticles.length > 0 && (
        <div className="text-center pt-8">
          <button className="bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-semibold px-8 py-3 rounded-xl border border-gray-200 dark:border-gray-700 hover:border-purple-400 hover:text-purple-600 transition-all">
            Load More Articles
          </button>
        </div>
      )}
    </div>
  );
}
