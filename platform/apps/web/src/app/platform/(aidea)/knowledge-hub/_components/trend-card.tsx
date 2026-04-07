'use client';

import { Trend } from './types';
import { TrendingUp, TrendingDown, Minus, ArrowRight } from 'lucide-react';
import Link from 'next/link';

interface TrendCardProps {
  trend: Trend;
}

export function TrendCard({ trend }: TrendCardProps) {
  const getMomentumIcon = () => {
    switch (trend.momentum) {
      case 'Rising':
        return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'Declining':
        return <TrendingDown className="w-4 h-4 text-red-500" />;
      default:
        return <Minus className="w-4 h-4 text-gray-500" />;
    }
  };

  const getMomentumColor = () => {
    switch (trend.momentum) {
      case 'Rising':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'Declining':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-lg transition-all duration-300 group">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-lg font-bold text-gray-900 group-hover:text-purple-600 transition-colors">
              {trend.name}
            </h3>
            {getMomentumIcon()}
          </div>
          <p className="text-xs text-gray-500">{trend.category}</p>
        </div>
        <div
          className={`px-3 py-1 rounded-full text-xs font-medium border ${getMomentumColor()}`}
        >
          {trend.momentum}
        </div>
      </div>

      {/* Description */}
      <p className="text-sm text-gray-600 mb-4 line-clamp-2">{trend.description}</p>

      {/* Growth Rate */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-gray-500">Growth Rate</span>
          <span className="text-sm font-bold text-purple-600">+{trend.growthRate}%</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-gradient-to-r from-purple-500 to-blue-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${Math.min(trend.growthRate, 100)}%` }}
          />
        </div>
      </div>

      {/* Mini Chart */}
      <div className="mb-4 h-16 flex items-end gap-1">
        {trend.dataPoints.map((point, index) => (
          <div key={index} className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-full bg-gradient-to-t from-purple-500 to-purple-300 rounded-t transition-all duration-300 hover:from-purple-600 hover:to-purple-400"
              style={{ height: `${point.value}%` }}
            />
          </div>
        ))}
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-2 mb-4">
        {trend.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="text-xs bg-purple-50 text-purple-700 px-2 py-1 rounded-full"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Industries */}
      {trend.industry && trend.industry.length > 0 && (
        <div className="mb-4">
          <p className="text-xs text-gray-500 mb-2">Industries:</p>
          <div className="flex flex-wrap gap-2">
            {trend.industry.map((ind) => (
              <span key={ind} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                {ind}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Prediction */}
      {trend.prediction && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
          <p className="text-xs text-blue-700">
            <span className="font-semibold">Prediction:</span> {trend.prediction}
          </p>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        <div className="text-xs text-gray-500">
          <span className="font-medium">{trend.relatedArticles.length}</span> articles •{' '}
          <span className="font-medium">{trend.relatedIdeas.length}</span> ideas
        </div>
        <Link
          href={`/platform/knowledge-hub/trends/${trend.id}`}
          className="text-xs text-purple-600 hover:text-purple-700 font-medium flex items-center gap-1 group-hover:gap-2 transition-all"
        >
          Explore
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}