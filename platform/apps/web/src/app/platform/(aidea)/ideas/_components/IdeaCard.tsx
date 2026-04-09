'use client';

import Link from 'next/link';
import { MessageSquare, Eye, Paperclip, TrendingUp } from 'lucide-react';
import { type Idea, CATEGORY_CONFIG } from './types';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import { VoteButton } from './VoteButton';

interface IdeaCardProps {
  idea: Idea;
  layout?: 'grid' | 'list';
}

export function IdeaCard({ idea, layout = 'grid' }: IdeaCardProps) {
  const catCfg = CATEGORY_CONFIG[idea.category];
  // تغییر رنگ برای "Trending" و "Hot"
  const isTrending = idea.votes > 200;

  if (layout === 'list') {
    return (
      <Link href={`/ideas/${idea.id}`} className="block group">
        {/* تغییر رنگ پس‌زمینه، حاشیه و Hover Effect */}
        <div className="bg-[#141419] border border-white/10 rounded-xl p-4 hover:border-purple-500/40 transition-all duration-200 flex gap-4 items-start">
          {/* Vote */}
          <div className="flex-shrink-0">
            <VoteButton votes={idea.votes} hasVoted={idea.hasVoted} size="sm" />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <StatusBadge status={idea.status} size="sm" />
              <PriorityBadge priority={idea.priority} />
              {/* تغییر رنگ متن دسته‌بندی */}
              <span className="text-xs text-gray-400">{catCfg.icon} {catCfg.label}</span>
              {isTrending && (
                // تغییر رنگ متن Trending
                <span className="text-xs bg-purple-500/10 text-purple-400 border border-purple-700 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <TrendingUp size={10} /> Trending
                </span>
              )}
            </div>

            {/* تغییر رنگ عنوان و Hover Effect */}
            <h3 className="font-semibold text-white group-hover:text-purple-300 transition-colors truncate">
              {idea.title}
            </h3>
            {/* تغییر رنگ توضیحات کوتاه */}
            <p className="text-sm text-gray-500 mt-0.5 truncate">{idea.shortDescription}</p>

            {/* تغییر رنگ جزئیات پایین (تاریخ، آیکون‌ها و ...) */}
            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
              <img
                src={idea.author.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${idea.author.name}`}
                alt={idea.author.name}
                className="w-5 h-5 rounded-full"
              />
              <span className="text-gray-300">{idea.author.name}</span> {/* نام نویسنده */}
              <span className="flex items-center gap-1 text-gray-400"><MessageSquare size={11} /> {idea.commentsCount}</span>
              <span className="flex items-center gap-1 text-gray-400"><Eye size={11} /> {idea.viewsCount.toLocaleString()}</span>
              {idea.attachments.length > 0 && (
                <span className="flex items-center gap-1 text-gray-400"><Paperclip size={11} /> {idea.attachments.length}</span>
              )}
              <span className="ml-auto text-gray-500">{new Date(idea.createdAt).toLocaleDateString()}</span> {/* تاریخ */}
            </div>
          </div>

          {/* Tags */}
          <div className="hidden lg:flex items-center gap-1 flex-shrink-0">
            {idea.tags.slice(0, 2).map(tag => (
              // تغییر رنگ تگ‌ها
              <span key={tag.id} className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded">
                {tag.label}
              </span>
            ))}
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link href={`/ideas/${idea.id}`} className="block group h-full">
      {/* تغییر رنگ پس‌زمینه، حاشیه و Hover Effect */}
      <div className="h-full bg-[#141419] border border-white/10 rounded-xl p-5 flex flex-col gap-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <StatusBadge status={idea.status} size="sm" />
              {isTrending && (
                // تغییر رنگ Hot Badge
                <span className="text-xs bg-purple-500/10 text-purple-400 border border-purple-700 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                  <TrendingUp size={10} /> Hot
                </span>
              )}
            </div>
            {/* تغییر رنگ عنوان و Hover Effect */}
            <h3 className="font-semibold text-white group-hover:text-purple-300 transition-colors line-clamp-2">
              {idea.title}
            </h3>
          </div>
          <VoteButton votes={idea.votes} hasVoted={idea.hasVoted} size="sm" />
        </div>

        {/* Description */}
        {/* تغییر رنگ توضیحات */}
        <p className="text-sm text-gray-400 line-clamp-2 flex-1">{idea.shortDescription}</p>

        {/* Tags */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* تغییر رنگ تگ دسته‌بندی */}
          <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded">
            {catCfg.icon} {catCfg.label}
          </span>
          {idea.tags.slice(0, 2).map(tag => (
            // تغییر رنگ تگ‌ها
            <span key={tag.id} className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded">
              {tag.label}
            </span>
          ))}
        </div>

        {/* Footer */}
        {/* تغییر رنگ جزئیات پایین (تاریخ، آیکون‌ها و ...) */}
        <div className="flex items-center justify-between pt-3 border-t border-white/10">
          <div className="flex items-center gap-2">
            <img
              src={idea.author.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${idea.author.name}`}
              alt={idea.author.name}
              className="w-6 h-6 rounded-full"
            />
            <span className="text-xs text-gray-300 truncate max-w-[100px]">{idea.author.name}</span> {/* نام نویسنده */}
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1 text-gray-400"><MessageSquare size={12} /> {idea.commentsCount}</span>
            <span className="flex items-center gap-1 text-gray-400"><Eye size={12} /> {idea.viewsCount.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
