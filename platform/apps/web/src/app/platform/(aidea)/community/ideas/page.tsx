// community/ideas/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Search, Lightbulb, TrendingUp, Clock, ThumbsUp,
  MessageSquare, Plus, Filter, CheckCircle, XCircle,
} from 'lucide-react';
// فرض می‌کنیم MOCK_IDEAS و type ها در مسیر مشخص شده وجود دارند
// import { MOCK_IDEAS, type Idea, type IdeaStatus } from '../_components/types';

// تعریف نمونه برای MOCK_IDEAS و IdeaStatus چون در دسترس نیستند
// در کد واقعی، اینها باید از فایل types وارد شوند
type IdeaStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'implemented';
type Idea = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: IdeaStatus;
  tags?: string[];
  votes: { up: number; down: number };
  commentCount: number;
  createdAt: string;
};

const MOCK_IDEAS: Idea[] = [
  {
    id: '1',
    title: 'New Dashboard Design',
    description: 'A fresh look for the main dashboard with better usability and modern aesthetics.',
    category: 'UI/UX',
    status: 'approved',
    tags: ['design', 'ux', 'dashboard'],
    votes: { up: 150, down: 5 },
    commentCount: 25,
    createdAt: '2024-01-10T10:00:00Z',
  },
  {
    id: '2',
    title: 'Mobile App Push Notifications',
    description: 'Implement push notifications for key events in the mobile app.',
    category: 'Features',
    status: 'under_review',
    tags: ['mobile', 'notifications'],
    votes: { up: 80, down: 2 },
    commentCount: 15,
    createdAt: '2024-01-12T11:30:00Z',
  },
  {
    id: '3',
    title: 'Dark Mode Toggle',
    description: 'Add a dark mode option to the web application for better user experience.',
    category: 'Features',
    status: 'implemented',
    tags: ['ui', 'dark-mode', 'ux'],
    votes: { up: 200, down: 10 },
    commentCount: 40,
    createdAt: '2024-01-05T09:15:00Z',
  },
   {
    id: '4',
    title: 'API Rate Limiting Improvement',
    description: 'Enhance the API rate limiting to prevent abuse and improve performance.',
    category: 'Performance',
    status: 'submitted',
    votes: { up: 50, down: 1 },
    commentCount: 8,
    createdAt: '2024-01-14T14:00:00Z',
  },
   {
    id: '5',
    title: 'User Profile Redesign',
    description: 'Complete overhaul of the user profile page with new sections and better data display.',
    category: 'UI/UX',
    status: 'draft',
    votes: { up: 30, down: 0 },
    commentCount: 5,
    createdAt: '2024-01-15T16:20:00Z',
  },
];
// ─────────────────────────────────────────────
// Idea Card
// ─────────────────────────────────────────────
function IdeaCard({ idea }: { idea: Idea }) {
  // این بخش رنگ‌ها و آیکون‌ها رو مطابق پالت جدید تنظیم می‌کنیم
  const statusConfig: Record<IdeaStatus, { color: string; icon: React.ReactNode; label: string }> = {
    draft: {
      // رنگ تیره با متن خاکستری
      color: 'bg-gray-700/30 text-gray-400', 
      icon: <Clock size={12} />,
      label: 'Draft',
    },
    submitted: {
      // رنگ بنفش ملایم
      color: 'bg-purple-600/20 text-purple-300',
      icon: <Clock size={12} />,
      label: 'Submitted',
    },
    under_review: {
      // رنگ کهربایی ملایم
      color: 'bg-amber-500/20 text-amber-400', 
      icon: <Clock size={12} />,
      label: 'Under Review',
    },
    approved: {
      // رنگ سبز ملایم
      color: 'bg-emerald-500/20 text-emerald-400',
      icon: <CheckCircle size={12} />,
      label: 'Approved',
    },
    rejected: {
      // رنگ قرمز ملایم
      color: 'bg-red-500/20 text-red-400',
      icon: <XCircle size={12} />,
      label: 'Rejected',
    },
    implemented: {
      // رنگ بنفش روشن‌تر
      color: 'bg-purple-500/30 text-purple-400', 
      icon: <CheckCircle size={12} />,
      label: 'Implemented',
    },
  };


  const cfg = statusConfig[idea.status];

  return (
    // پس‌زمینه کارت و حاشیه تیره
    <Link
      href={`/community/ideas/${idea.id}`}
      className="block bg-[#141419] border border-gray-800 rounded-xl p-5 hover:border-purple-500/50 transition-all group"
    >
      {/* Header */}
      <div className="flex items-start gap-3 mb-3">
        {/* آیکون سرتیتر بنفش */}
        <div className="p-2.5 rounded-lg bg-purple-600 flex-shrink-0">
          <Lightbulb size={18} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {/* استایل وضعیت با رنگ‌های جدید */}
            <span
              className={`text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1 ${cfg.color}`}
            >
              {cfg.icon}
              {cfg.label}
            </span>
            {/* متن دسته بندی با رنگ خاکستری */}
            <span className="text-xs text-gray-500">{idea.category}</span>
          </div>

          {/* عنوان با رنگ سفید/خاکستری روشن و هاور بنفش */}
          <h3 className="font-semibold text-white group-hover:text-purple-300 transition-colors line-clamp-1">
            {idea.title}
          </h3>

          {/* توضیحات با رنگ خاکستری */}
          <p className="text-sm text-gray-400 mt-1 line-clamp-2">{idea.description}</p>
        </div>
      </div>

      {/* Tags */}
      {idea.tags && idea.tags.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap mb-3">
          {idea.tags.map((tag) => (
            // تگ‌ها با پس‌زمینه خاکستری تیره
            <span key={tag} className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded">
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-4">
          {/* آیکون‌ها و اعداد با رنگ خاکستری */}
          <span className="flex items-center gap-1">
            <ThumbsUp size={12} className="text-gray-400" /> {idea.votes.up.toLocaleString()}
          </span>
          <span className="flex items-center gap-1">
            <MessageSquare size={12} className="text-gray-400" /> {idea.commentCount.toLocaleString()}
          </span>
        </div>

        {/* تاریخ با رنگ خاکستری */}
        <span className="flex items-center gap-1">
          <Clock size={12} className="text-gray-400" />
          {new Date(idea.createdAt).toLocaleDateString()}
        </span>
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────
// Page Component
// ─────────────────────────────────────────────
export default function IdeasPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  // این مقدار را به 'approved' تغییر دهید تا فقط ایده‌های تایید شده نمایش داده شوند
  // const [statusFilter, setStatusFilter] = useState('approved'); 
  const [sortBy, setSortBy] = useState<'recent' | 'popular' | 'voted'>('recent');

  const filtered = MOCK_IDEAS.filter((idea) => {
    const searchMatch =
      idea.title.toLowerCase().includes(search.toLowerCase()) ||
      idea.description.toLowerCase().includes(search.toLowerCase());

    // فیلتر وضعیت، 'all' را هم شامل می‌شود
    const statusMatch = statusFilter === 'all' || idea.status === statusFilter;

    return searchMatch && statusMatch;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'recent') {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }

    if (sortBy === 'popular') {
      return b.commentCount - a.commentCount;
    }

    // فرض می‌کنیم votes.up برای مرتب‌سازی استفاده می‌شود
    return b.votes.up - a.votes.up; 
  });


  return (
    // پس‌زمینه کلی صفحه: مشکی تیره
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8 bg-[#0c0c0e]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-3">
            {/* آیکون سرتیتر زرد/کهربایی */}
            <Lightbulb size={20} className="text-amber-400" /> 
            {/* عنوان سفید */}
            <h1 className="text-2xl font-bold text-white">Ideas Hub</h1>
          </div>
          {/* توضیحات خاکستری */}
          <p className="text-gray-400">Submit ideas and shape the community roadmap</p>
        </div>

        {/* دکمه "Submit Idea" با رنگ بنفش تیره و هاور بنفش روشن‌تر */}
        <Link
          href="/community/ideas/new"
          className="px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors flex items-center gap-2"
        >
          <Plus size={18} className="text-white" />
          Submit Idea
        </Link>
      </div>

      {/* Controls */}
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          {/* آیکون سرچ خاکستری */}
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />
          {/* فیلد جستجو: پس‌زمینه خاکستری تیره، حاشیه خاکستری تیره، فوکوس بنفش */}
          <input
            type="text"
            placeholder="Search ideas..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#141419] border border-gray-800 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Select Box ها: پس‌زمینه خاکستری تیره، حاشیه خاکستری تیره، فوکوس بنفش */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 bg-[#141419] border border-gray-800 rounded-lg text-sm text-white focus:outline-none focus:border-purple-500/50"
          >
            <option value="all">All Status</option>
            {/* این مقادیر را با توجه به مقادیر واقعی در MOCK_IDEAS تنظیم کنید */}
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="implemented">Implemented</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-2.5 bg-[#141419] border border-gray-800 rounded-lg text-sm text-white focus:outline-none focus:border-purple-500/50"
          >
            <option value="recent">Most Recent</option>
            <option value="popular">Most Discussed</option>
            <option value="voted">Most Upvoted</option>
          </select>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        {/* متن تعداد نتایج با رنگ خاکستری */}
        <p className="text-sm text-gray-400">
          {sorted.length} {sorted.length === 1 ? 'idea' : 'ideas'} found
        </p>
      </div>

      {/* Ideas List */}
      {/* گرید با دو ستون در md و بالاتر */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {sorted.map((idea) => (
          <IdeaCard key={idea.id} idea={idea} />
        ))}
      </div>

      {/* Empty State */}
      {sorted.length === 0 && (
        <div className="text-center py-16">
          {/* آیکون خالی با رنگ خاکستری تیره */}
          <Lightbulb size={48} className="mx-auto text-gray-700 mb-4" />
          {/* متن‌های وضعیت خالی با رنگ خاکستری */}
          <p className="text-gray-400 mb-2">No ideas found</p>
          <p className="text-sm text-gray-600 mb-4">Try adjusting your search or filters</p>
          {/* دکمه ارسال ایده جدید با رنگ بنفش */}
          <Link
            href="/community/ideas/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
          >
            <Plus size={18} className="text-white" />
            Submit an Idea
          </Link>
        </div>
      )}
    </div>
  );
}
