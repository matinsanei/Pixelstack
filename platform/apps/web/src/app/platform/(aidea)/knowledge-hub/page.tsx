// app/(platform)/platform/knowledge-hub/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  BookOpen,
  TrendingUp,
  Layers,
  Users,
  ArrowRight,
  Sparkles,
  Clock,
  Eye,
  Heart,
  Bookmark,
  Star,
  Flame,
  LineChart,
  Zap,
} from 'lucide-react';
import {
  mockStats,
  mockArticles,
  mockTrends,
  mockContributors,
} from './_components/types';
import { ArticleCard } from './_components/article-card';
import { TrendCard } from './_components/trend-card';

// ─────────────────────────────────────────────
// Helper: format numbers
// ─────────────────────────────────────────────
function fmt(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

// ─────────────────────────────────────────────
// Sub-component: Stat Card (Hero)
// ─────────────────────────────────────────────
function StatItem({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-purple-200">
        <Icon className="w-4 h-4" />
        <span className="text-sm">{label}</span>
      </div>
      <span className="text-3xl font-bold text-white">{value}</span>
      {sub && <span className="text-xs text-purple-300">{sub}</span>}
    </div>
  );
}

// ─────────────────────────────────────────────
// Sub-component: Section Header
// ─────────────────────────────────────────────
function SectionHeader({
  icon: Icon,
  title,
  sub,
  href,
  linkLabel = 'View All',
}: {
  icon: React.ElementType;
  title: string;
  sub?: string;
  href: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
          <Icon className="w-5 h-5 text-purple-600" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{title}</h2>
          {sub && <p className="text-sm text-gray-500">{sub}</p>}
        </div>
      </div>
      <Link
        href={href}
        className="flex items-center gap-1.5 text-sm text-purple-600 hover:text-purple-700 font-medium group"
      >
        {linkLabel}
        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  );
}

// ─────────────────────────────────────────────
// Sub-component: Featured Article (Hero Card)
// ─────────────────────────────────────────────
function FeaturedHeroCard({ article }: { article: (typeof mockArticles)[0] }) {
  return (
    <Link
      href={`/platform/knowledge-hub/articles/${article.slug}`}
      className="group relative block rounded-2xl overflow-hidden bg-gray-900 shadow-xl h-80"
    >
      {/* Background Image */}
      <Image
        src={article.coverImage}
        alt={article.title}
        fill
        className="object-cover opacity-60 group-hover:opacity-70 group-hover:scale-105 transition-all duration-500"
      />

      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

      {/* Badge */}
      <div className="absolute top-4 left-4 bg-purple-600 text-white text-xs font-medium px-3 py-1.5 rounded-full flex items-center gap-1.5">
        <Star className="w-3 h-3 fill-white" />
        Featured
      </div>

      {/* Level Badge */}
      <div
        className={`absolute top-4 right-4 text-xs font-medium px-3 py-1.5 rounded-full ${
          article.level === 'Advanced'
            ? 'bg-red-500/90 text-white'
            : article.level === 'Intermediate'
              ? 'bg-yellow-500/90 text-white'
              : 'bg-green-500/90 text-white'
        }`}
      >
        {article.level}
      </div>

      {/* Content */}
      <div className="absolute bottom-0 left-0 right-0 p-6">
        {/* Category */}
        <span className="text-purple-300 text-xs font-medium mb-2 block">
          {article.category}
        </span>

        {/* Title */}
        <h3 className="text-white text-xl font-bold mb-3 line-clamp-2 group-hover:text-purple-200 transition-colors">
          {article.title}
        </h3>

        {/* Meta */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Image
              src={article.author.avatar}
              alt={article.author.name}
              width={28}
              height={28}
              className="rounded-full border-2 border-white/50"
            />
            <span className="text-sm text-white/80">{article.author.name}</span>
          </div>

          <div className="flex items-center gap-3 text-white/70 text-xs">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {article.readTime} min
            </span>
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {fmt(article.stats.views)}
            </span>
            <span className="flex items-center gap-1">
              <Heart className="w-3.5 h-3.5" />
              {fmt(article.stats.likes)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────
// Sub-component: Compact Article Row
// ─────────────────────────────────────────────
function CompactArticleRow({
  article,
  rank,
}: {
  article: (typeof mockArticles)[0];
  rank: number;
}) {
  return (
    <Link
      href={`/platform/knowledge-hub/articles/${article.slug}`}
      className="flex items-center gap-4 p-3 rounded-xl hover:bg-purple-50 transition-colors group"
    >
      {/* Rank */}
      <span
        className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-bold shrink-0 ${
          rank === 1
            ? 'bg-yellow-100 text-yellow-700'
            : rank === 2
              ? 'bg-gray-100 text-gray-600'
              : rank === 3
                ? 'bg-orange-100 text-orange-600'
                : 'bg-gray-50 text-gray-400'
        }`}
      >
        {rank}
      </span>

      {/* Thumbnail */}
      <div className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-gray-100">
        <Image
          src={article.coverImage}
          alt={article.title}
          fill
          className="object-cover group-hover:scale-110 transition-transform duration-300"
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-semibold text-gray-900 line-clamp-1 group-hover:text-purple-600 transition-colors">
          {article.title}
        </h4>
        <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
          <span>{article.author.name}</span>
          <span className="flex items-center gap-0.5">
            <Eye className="w-3 h-3" />
            {fmt(article.stats.views)}
          </span>
          <span className="flex items-center gap-0.5">
            <Clock className="w-3 h-3" />
            {article.readTime}m
          </span>
        </div>
      </div>

      {/* Bookmark */}
      <button className="opacity-0 group-hover:opacity-100 transition-opacity text-gray-400 hover:text-purple-600">
        <Bookmark className="w-4 h-4" />
      </button>
    </Link>
  );
}

// ─────────────────────────────────────────────
// Sub-component: Contributor Card
// ─────────────────────────────────────────────
function ContributorCard({ user }: { user: (typeof mockContributors)[0] }) {
  return (
    <div className="flex flex-col items-center gap-3 p-4 bg-white rounded-xl border border-gray-200 hover:shadow-md hover:border-purple-200 transition-all group cursor-pointer">
      <div className="relative">
        <Image
          src={user.avatar}
          alt={user.name}
          width={56}
          height={56}
          className="rounded-full border-2 border-transparent group-hover:border-purple-400 transition-all"
        />
        {user.verified && (
          <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center border-2 border-white">
            <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 10" fill="currentColor">
              <path d="M8.5 2.5L4 7 1.5 4.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold text-gray-900">{user.name}</p>
        <p className="text-xs text-gray-500 mt-0.5">{user.role}</p>
      </div>
      <div className="flex gap-4 text-xs text-gray-500">
        <div className="text-center">
          <p className="font-semibold text-gray-800">{user.articlesCount}</p>
          <p>Articles</p>
        </div>
        <div className="text-center">
          <p className="font-semibold text-gray-800">{fmt(user.totalViews)}</p>
          <p>Reads</p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Sub-component: Quick Category Pills
// ─────────────────────────────────────────────
const CATEGORY_ICONS: Record<string, React.ElementType> = {
  'AI & Machine Learning': Sparkles,
  'Blockchain & Web3': Zap,
  'IoT & Hardware': Layers,
  'Cloud & DevOps': LineChart,
  'Product Design': Star,
  'Business Strategy': TrendingUp,
  'Research & Innovation': BookOpen,
  Sustainability: Flame,
  HealthTech: Heart,
};

function CategoryPills() {
  const [active, setActive] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap gap-2 mb-8">
      {Object.entries(CATEGORY_ICONS).map(([cat, Icon]) => (
        <button
          key={cat}
          onClick={() => setActive(active === cat ? null : cat)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
            active === cat
              ? 'bg-purple-600 text-white border-purple-600'
              : 'bg-white text-gray-700 border-gray-200 hover:border-purple-400 hover:text-purple-600'
          }`}
        >
          <Icon className="w-3 h-3" />
          {cat}
        </button>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────
export default function KnowledgeHubPage() {
  const featuredArticles = mockArticles.filter((a) => a.featured);
  const recentArticles = [...mockArticles]
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    .slice(0, 4);
  const topTrends = mockTrends.filter((t) => t.momentum === 'Rising').slice(0, 3);

  return (
    <div className="space-y-12">
      {/* ───── HERO: Stats Banner ───── */}
      <section className="relative bg-gradient-to-br from-purple-600 via-purple-700 to-blue-700 rounded-2xl p-8 overflow-hidden shadow-xl">
        {/* decorative circles */}
        <div className="absolute -top-10 -right-10 w-56 h-56 bg-white/5 rounded-full" />
        <div className="absolute -bottom-16 -left-8 w-64 h-64 bg-white/5 rounded-full" />

        <div className="relative z-10">
          {/* Title row */}
          <div className="flex items-start justify-between mb-8">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
                  <BookOpen className="w-4 h-4 text-white" />
                </div>
                <span className="text-purple-200 text-sm font-medium">Knowledge Hub</span>
              </div>
              <h1 className="text-3xl font-bold text-white leading-tight">
                Learn, Explore,
                <br />
                <span className="text-purple-200">Innovate</span>
              </h1>
              <p className="text-purple-200 text-sm mt-2 max-w-md">
                Structured knowledge for builders, researchers, and innovators — all in one place.
              </p>
            </div>

            {/* CTA */}
            <div className="hidden md:flex flex-col gap-2">
              <Link
                href="/platform/knowledge-hub/articles"
                className="bg-white text-purple-700 text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-purple-50 transition-colors flex items-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                Browse Articles
              </Link>
              <Link
                href="/platform/knowledge-hub/trends"
                className="bg-white/10 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-white/20 transition-colors flex items-center gap-2 border border-white/20"
              >
                <TrendingUp className="w-4 h-4" />
                View Trends
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
            <StatItem
              icon={BookOpen}
              label="Articles"
              value={mockStats.totalArticles.toLocaleString()}
              sub="Total Published"
            />
            <StatItem
              icon={TrendingUp}
              label="Trends"
              value={mockStats.totalTrends}
              sub="Active Trends"
            />
            <StatItem
              icon={Layers}
              label="Categories"
              value={mockStats.totalCategories}
              sub="Topics Covered"
            />
            <StatItem
              icon={Users}
              label="Contributors"
              value={mockStats.totalContributors}
              sub="Expert Authors"
            />
            <StatItem
              icon={Eye}
              label="Monthly Reads"
              value={fmt(mockStats.monthlyReads)}
              sub={`+${mockStats.weeklyGrowth}% this week`}
            />
          </div>
        </div>
      </section>

      {/* ───── QUICK CATEGORY FILTER ───── */}
      <CategoryPills />

      {/* ───── FEATURED ARTICLES ───── */}
      <section>
        <SectionHeader
          icon={Star}
          title="Featured Articles"
          sub="Hand-picked by our editorial team"
          href="/platform/knowledge-hub/articles?filter=featured"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Hero Card (first featured) */}
          {featuredArticles[0] && (
            <FeaturedHeroCard article={featuredArticles[0]} />
          )}

          {/* Other featured stacked */}
          <div className="space-y-4">
            {featuredArticles.slice(1, 3).map((article) => (
              <ArticleCard key={article.id} article={article} variant="compact" />
            ))}
          </div>
        </div>
      </section>

      {/* ───── TRENDING TOPICS ───── */}
      <section>
        <SectionHeader
          icon={Flame}
          title="Trending Now"
          sub="What the community is talking about"
          href="/platform/knowledge-hub/trends"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {topTrends.map((trend) => (
            <TrendCard key={trend.id} trend={trend} />
          ))}
        </div>
      </section>

      {/* ───── MOST READ (TOP 5) ───── */}
      <section>
        <SectionHeader
          icon={TrendingUp}
          title="Most Read"
          sub="Top articles this month"
          href="/platform/knowledge-hub/articles?sort=views"
        />

        <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
          {[...mockArticles]
            .sort((a, b) => b.stats.views - a.stats.views)
            .slice(0, 5)
            .map((article, i) => (
              <CompactArticleRow key={article.id} article={article} rank={i + 1} />
            ))}
        </div>
      </section>

      {/* ───── RECENT ARTICLES ───── */}
      <section>
        <SectionHeader
          icon={BookOpen}
          title="Recent Publications"
          sub="Latest from the community"
          href="/platform/knowledge-hub/articles?sort=recent"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {recentArticles.map((article) => (
            <ArticleCard key={article.id} article={article} variant="default" />
          ))}
        </div>
      </section>

      {/* ───── TOP CONTRIBUTORS ───── */}
      <section>
        <SectionHeader
          icon={Users}
          title="Top Contributors"
          sub="Most influential knowledge creators"
          href="/platform/knowledge-hub/contributors"
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {mockContributors.map((user) => (
            <ContributorCard key={user.id} user={user} />
          ))}
        </div>
      </section>

      {/* ───── BOTTOM CTA ───── */}
      <section className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 rounded-2xl p-8 text-center">
        <div className="w-14 h-14 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Sparkles className="w-7 h-7 text-purple-600" />
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">
          Share Your Knowledge
        </h3>
        <p className="text-gray-600 text-sm mb-6 max-w-md mx-auto">
          Have insights to share? Write an article, post a research finding, or submit a trend observation.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button className="bg-purple-600 text-white text-sm font-semibold px-6 py-2.5 rounded-xl hover:bg-purple-700 transition-colors flex items-center gap-2 justify-center">
            <BookOpen className="w-4 h-4" />
            Write Article
          </button>
          <button className="bg-white text-gray-700 text-sm font-semibold px-6 py-2.5 rounded-xl border border-gray-200 hover:border-purple-400 hover:text-purple-600 transition-all flex items-center gap-2 justify-center">
            <TrendingUp className="w-4 h-4" />
            Submit Trend
          </button>
        </div>
      </section>
    </div>
  );
}
