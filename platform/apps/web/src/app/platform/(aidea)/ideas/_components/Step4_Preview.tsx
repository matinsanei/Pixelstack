'use client';

import { Eye, Lightbulb, Clock } from 'lucide-react';
import { StatusBadge, PriorityBadge } from './StatusBadge';
import { VoteButton } from './VoteButton';
import { CATEGORY_CONFIG, type IdeaCategory, type IdeaPriority } from './types';

interface PreviewProps {
  title: string;
  shortDescription: string;
  description: string;
  category: IdeaCategory;
  priority: IdeaPriority;
  tags: string[];
}

export function Step4_Preview({ title, shortDescription, description, category, priority, tags }: PreviewProps) {
  const catCfg = CATEGORY_CONFIG[category];
  const wordCount = description.trim().split(/\s+/).filter(Boolean).length;

  // رنگ‌های اصلی تم تاریک (مطابق با تنظیمات قبلی)
  const mainBg = '#0c0c0e'; // پس‌زمینه کلی
  const cardBg = '#141419'; // پس‌زمینه کارت‌ها و عناصر داخلی
  const textColor = '#d1d5db'; // متن اصلی (gray-300)
  const mutedTextColor = '#9ca3af'; // متن کم‌رنگ‌تر (gray-400)
  const subtleBorder = 'border-white/10'; // حاشیه ظریف
  const cardBorder = 'border-purple-500/30'; // حاشیه برجسته کارت (با تم بنفش)
  const accentColor = '#9333ea'; // بنفش اصلی (purple-600)
  const accentBg = 'bg-purple-500/20'; // پس‌زمینه تاکید بنفش
  const successColor = '#10b981'; // رنگ سبز برای تیک‌ها (emerald-400)


  return (
    <div className="space-y-6" style={{ backgroundColor: mainBg, color: textColor }}>
      <div>
        <h2 className="text-lg font-semibold text-white mb-1">Preview</h2>
        <p className="text-sm text-gray-500">This is how your idea will appear publicly. Review before submitting.</p>
      </div>

      {/* Card Preview */}
      <div className={`bg-[${cardBg}] ${cardBorder} rounded-xl p-6 space-y-4`}>
        {/* Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* StatusBadge و PriorityBadge باید رنگ‌های داخلی‌شان با تم جدید هماهنگ شود */}
          {/* اگر این کامپوننت‌ها از tailwind استفاده می‌کنند، نیازی به تغییر اینجا نیست، خودشان تم را می‌گیرند */}
          {/* فرض می‌کنیم StatusBadge و PriorityBadge از رنگ‌های کلی تم تبعیت می‌کنند */}
          <StatusBadge status="pending" />
          <PriorityBadge priority={priority} />
          <span className={`text-xs bg-[${accentBg}] text-purple-400 px-2 py-1 rounded`}>
            {catCfg.icon} {catCfg.label}
          </span>
        </div>

        {/* Title + Vote */}
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-xl font-bold text-white">{title || 'Your Idea Title'}</h3>
          {/* VoteButton باید خودش رنگ‌های تم را دریافت کند */}
          <VoteButton votes={0} hasVoted={false} size="md" />
        </div>

        {/* Short desc */}
        <p className="text-gray-400 text-sm">{shortDescription || 'Your brief summary will appear here.'}</p>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {tags.map(tag => (
              <span key={tag} className={`text-xs ${accentBg} text-purple-400 border border-purple-700 px-2 py-0.5 rounded-lg`}>
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Full description preview */}
        <div className="pt-4 border-t border-gray-800">
          <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed line-clamp-6">
            {description || 'Your detailed description will appear here...'}
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-4 border-t border-gray-800 text-xs text-gray-600">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Eye size={12} className="text-gray-600" /> 0 views
            </span>
            <span className="flex items-center gap-1">
              <Lightbulb size={12} className="text-gray-600" /> {wordCount} words
            </span>
          </div>
          <span className="flex items-center gap-1">
            <Clock size={12} className="text-gray-600" /> Just now
          </span>
        </div>
      </div>

      {/* Checklist */}
      <div className={`bg-[${cardBg}] border ${subtleBorder} rounded-xl p-4 space-y-2`}>
        <p className="text-xs font-semibold text-gray-400 mb-3">Pre-submission checklist</p>
        {[
          { label: 'Title is descriptive',         ok: title.length >= 10               },
          { label: 'Summary is clear',             ok: shortDescription.length >= 20    },
          { label: 'Description is detailed',      ok: description.length >= 100        },
          { label: 'Category selected',            ok: true                             },
          { label: 'Tags added (optional)',        ok: tags.length > 0, optional: true  },
        ].map(({ label, ok, optional }) => (
          <div key={label} className="flex items-center gap-2 text-sm">
            <span className={ok ? `text-[${successColor}]` : optional ? 'text-gray-600' : `text-[${accentColor}]`}>
              {ok ? '✓' : optional ? '○' : '!'}
            </span>
            <span className={ok ? 'text-gray-300' : optional ? 'text-gray-600' : `text-[${accentColor}]`}>
              {label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
