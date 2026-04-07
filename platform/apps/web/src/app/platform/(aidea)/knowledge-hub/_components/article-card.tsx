'use client';

import { Article } from './types';
import { Clock, Eye, Heart, MessageCircle, Bookmark, TrendingUp } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

interface ArticleCardProps {
  article: Article;
  variant?: 'default' | 'featured' | 'compact';
}

export function ArticleCard({ article, variant = 'default' }: ArticleCardProps) {
  const isCompact = variant === 'compact';
  const isFeatured = variant === 'featured';

  return (
    <Link
      href={`/platform/knowledge-hub/articles/${article.slug}`}
      className={`group block bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-lg transition-all duration-300 ${
        isFeatured ? 'md:flex md:flex-row' : ''
      }`}
    >
      {/* Cover Image */}
      <div
        className={`relative overflow-hidden bg-gray-100 dark:bg-gray-800 ${
          isFeatured ? 'md:w-1/2' : isCompact ? 'h-40' : 'h-48'
        }`}
      >
        <Image
          src={article.coverImage}
          alt={article.title}
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {article.featured && (
          <div className="absolute top-3 left-3 bg-purple-600 text-white text-xs font-medium px-3 py-1 rounded-full flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            Featured
          </div>
        )}
        <div className="absolute top-3 right-3 bg-white/90 dark:bg-gray-900/70 backdrop-blur-sm text-gray-700 dark:text-gray-300 text-xs font-medium px-2 py-1 rounded">
          {article.category}
        </div>
      </div>

      {/* Content */}
      <div className={`p-5 ${isFeatured ? 'md:w-1/2 flex flex-col justify-between' : ''}`}>
        {/* Author */}
        <div className="flex items-center gap-2 mb-3">
          <Image
            src={article.author.avatar}
            alt={article.author.name}
            width={32}
            height={32}
            className="rounded-full"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1">
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                {article.author.name}
              </p>
              {article.author.verified && (
                <svg className="w-4 h-4 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">{article.author.role}</p>
          </div>
        </div>

        {/* Title */}
        <h3
          className={`font-bold text-gray-900 dark:text-gray-100 mb-2 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors line-clamp-2 ${
            isFeatured ? 'text-2xl' : isCompact ? 'text-base' : 'text-lg'
          }`}
        >
          {article.title}
        </h3>

        {/* Summary */}
        {!isCompact && (
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-2">
            {article.summary}
          </p>
        )}

        {/* Tags */}
        <div className="flex flex-wrap gap-2 mb-4">
          {article.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 px-2 py-1 rounded-full hover:bg-purple-100 dark:hover:bg-purple-900 hover:text-purple-700 dark:hover:text-purple-300 transition-colors"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {article.readTime} min
            </span>
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" />
              {article.stats.views.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
            <button className="flex items-center gap-1 hover:text-red-500 dark:hover:text-red-400 transition-colors">
              <Heart className="w-3.5 h-3.5" />
              {article.stats.likes}
            </button>
            <button className="flex items-center gap-1 hover:text-blue-500 dark:hover:text-blue-300 transition-colors">
              <MessageCircle className="w-3.5 h-3.5" />
              {article.stats.comments}
            </button>
            <button className="flex items-center gap-1 hover:text-purple-500 dark:hover:text-purple-300 transition-colors">
              <Bookmark className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
}
