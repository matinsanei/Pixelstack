"use client";

import React, { useState, useRef, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import Icon from '@/shared/ui/AppIcon';
import { useClickOutside } from '@/shared/hooks/useClickOutside';
import { SortValue, sortMap } from '@/shared/types/filters';

interface SortOption {
  value: SortValue;
  labelKey: string;
  icon: string;
}

interface SortDropdownProps {
  currentSort: SortValue;
  onSortChange: (sortValue: SortValue) => void;
}

const sortOptions: SortOption[] = [
  { value: 'relevance', labelKey: 'sortRelevance', icon: 'Crosshair' },
  { value: 'most-viewed', labelKey: 'sortMostViewed', icon: 'Eye' },
  { value: 'newest', labelKey: 'sortNewest', icon: 'Sparkles' },
  { value: 'best-selling', labelKey: 'sortBestSelling', icon: 'TrendingUp' },
  { value: 'cheapest', labelKey: 'sortCheapest', icon: 'ArrowDown' },
  { value: 'most-expensive', labelKey: 'sortMostExpensive', icon: 'ArrowUp' },
  { value: 'fastest-delivery', labelKey: 'sortFastestDelivery', icon: 'Rocket' },
  { value: 'buyers-choice', labelKey: 'sortBuyersChoice', icon: 'ThumbsUp' },
  { value: 'featured', labelKey: 'sortFeatured', icon: 'BadgeCheck' },
];

const SortDropdown: React.FC<SortDropdownProps> = ({ currentSort, onSortChange }) => {
  const t = useTranslations('common');
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, x: 0, left: 0, moved: false });

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    const el = scrollRef.current;
    if (!el) return;
    drag.current = { active: true, x: e.clientX, left: el.scrollLeft, moved: false };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }, []);
  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!drag.current.active) return;
    const el = scrollRef.current;
    if (!el) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 3) drag.current.moved = true;
    el.scrollLeft = drag.current.left - dx;
  }, []);
  const onPointerUp = useCallback((e: React.PointerEvent) => {
    drag.current.active = false;
    (e.target as Element).releasePointerCapture?.(e.pointerId);
  }, []);
  const handleChipClick = useCallback((value: SortValue) => {
    if (drag.current.moved) return;
    onSortChange(value);
  }, [onSortChange]);

  useClickOutside(dropdownRef, () => setIsOpen(false));

  const currentOption = sortOptions.find(option => option.value === currentSort) || sortOptions[0];

  return (
    <>
      {/* DESKTOP — draggable sort chips (grab to scroll) */}
      <div
        ref={scrollRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
        className="hidden md:flex items-center gap-2 bg-gradient-to-r from-purple-50/50 via-white to-purple-50/50 dark:from-purple-500/[0.04] dark:via-white/[0.01] dark:to-purple-500/[0.04] p-1 rounded-xl ring-1 ring-purple-200/50 dark:ring-purple-500/10 overflow-x-auto max-w-full scrollbar-hide select-none cursor-grab active:cursor-grabbing"
        style={{ scrollbarWidth: 'none' } as React.CSSProperties}
      >
        {sortOptions.map((option) => {
          const isActive = currentSort === option.value;
          return (
            <button
              key={option.value}
              onClick={() => handleChipClick(option.value)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all duration-200 whitespace-nowrap group shrink-0 ${
                isActive
                  ? 'bg-gradient-to-br from-purple-600 to-purple-700 dark:from-purple-500 dark:to-purple-600 text-white shadow-md shadow-purple-300/40 dark:shadow-purple-900/40 ring-1 ring-purple-400/50 dark:ring-purple-400/30'
                  : 'text-gray-700 dark:text-gray-300 bg-white dark:bg-white/[0.04] border border-gray-200/60 dark:border-white/10 hover:bg-purple-50 dark:hover:bg-purple-500/[0.08] hover:border-purple-200 dark:hover:border-purple-500/20 hover:text-purple-700 dark:hover:text-purple-300'
              }`}
            >
              <Icon
                name={option.icon}
                size={13}
                className={`${isActive ? 'text-white/90' : 'text-gray-500 dark:text-gray-400 group-hover:text-purple-500 dark:group-hover:text-purple-400'}`}
              />
              <span>{t(option.labelKey)}</span>
            </button>
          );
        })}
      </div>

      {/* MOBILE — compact dropdown */}
      <div className="relative z-20 md:hidden" ref={dropdownRef}>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-[#16161a] border border-gray-200 dark:border-white/[0.04] rounded-lg hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-all duration-200 group"
          aria-label={`Sort by ${t(currentOption.labelKey)}`}
          aria-expanded={isOpen}
        >
          <Icon name={currentOption.icon} size={15} className="text-gray-400 dark:text-gray-500 shrink-0" />
          <span className="text-xs font-medium text-gray-600 dark:text-gray-400">
            {t(currentOption.labelKey)}
          </span>
          <Icon
            name='ChevronDown'
            size={14}
            className={`text-gray-400 dark:text-gray-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {isOpen && (
          <div className="absolute top-full right-0 mt-2 w-52 bg-white dark:bg-[#1e1e23] border border-gray-100 dark:border-white/[0.06] rounded-xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.15)] dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.6)] z-50 overflow-hidden animate-fade-in">
            <div className="p-1.5">
              {sortOptions.map((option) => {
                const isActive = currentSort === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() => { onSortChange(option.value); setIsOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm rounded-lg transition-all duration-150 ${
                      isActive
                        ? 'bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 font-medium'
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 font-normal'
                    }`}
                  >
                    <Icon
                      name={option.icon}
                      size={15}
                      className={isActive ? 'text-purple-500 dark:text-purple-400' : 'text-gray-400 dark:text-gray-500'}
                    />
                    <span className="flex-1 text-left">{t(option.labelKey)}</span>
                    {isActive && (
                      <Icon name='Check' size={15} className='text-purple-400 dark:text-purple-500 shrink-0' />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default SortDropdown;
