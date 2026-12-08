'use client';

import React, { useState, useMemo } from 'react';
import { FiSearch, FiMessageSquare, FiCopy, FiCheck, FiZap } from 'react-icons/fi';
import { toast } from 'sonner';
import type { AiModel, ModelCategory } from '../data/models';
import ProviderLogo from './ProviderLogo';

interface ExploreViewProps {
  isFa: boolean;
  models: AiModel[];
  onStartChatWithModel: (model: AiModel) => void;
}

export default function ExploreView({
  isFa,
  models,
  onStartChatWithModel,
}: ExploreViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | ModelCategory>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories: { id: 'all' | ModelCategory; label: string }[] = [
    { id: 'all', label: isFa ? 'همه مدل‌ها' : 'All Models' },
    { id: 'flagship', label: isFa ? 'پرچمدار' : 'Flagship' },
    { id: 'reasoning', label: isFa ? 'استدلال و کدنویسی' : 'Reasoning & Code' },
    { id: 'fast', label: isFa ? 'سریع و اقتصادی' : 'Fast & Economical' },
    { id: 'image', label: isFa ? 'تولید تصویر' : 'Image Gen' },
  ];

  const filtered = useMemo(() => {
    return models.filter((m) => {
      const matchCat = category === 'all' || m.category === category;
      const q = query.trim().toLowerCase();
      const matchQuery =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.provider.toLowerCase().includes(q) ||
        m.apiId.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [models, category, query]);

  const handleCopyId = (apiId: string, id: string) => {
    navigator.clipboard.writeText(apiId);
    setCopiedId(id);
    toast.success(isFa ? `شناسه ${apiId} کپی شد` : `Copied ${apiId}`);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="flex-1 px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
              {isFa ? 'اکسپلور مدل‌ها و بات‌های AI' : 'Explore AI Models & Bots'}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {isFa
                ? 'تمامی مدل‌ها با یک کلید API واحد و فرمت استاندارد OpenAI در دسترس هستند.'
                : 'Every model is accessible through one OpenAI-compatible endpoint.'}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <FiSearch className="w-4 h-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isFa ? 'جستجوی مدل یا سرویس‌دهنده...' : 'Search models or providers...'}
              className="w-full h-10 ps-9 pe-3 rounded-xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition border ${
                category === cat.id
                  ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                  : 'bg-white dark:bg-[#141418] text-zinc-600 dark:text-zinc-300 border-black/10 dark:border-white/10 hover:border-indigo-500/40'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Models Grid (2-col on mobile & desktop) */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="p-3 sm:p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-col justify-between gap-3 sm:gap-4 hover:border-indigo-500/40 transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <ProviderLogo model={m} size={20} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                          {m.name}
                        </h3>
                        {(isFa ? m.badge : m.badgeEn || m.badge) && (
                          <span className="text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium">
                            {isFa ? m.badge : m.badgeEn || m.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-zinc-400 font-mono truncate">{m.apiId}</div>
                    </div>
                  </div>
                  <span className="hidden sm:inline-block text-[11px] px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 font-medium shrink-0">
                    {m.contextWindow}
                  </span>
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {isFa ? m.descriptionFa : m.descriptionEn}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {m.capabilities.map((cap) => (
                    <span
                      key={cap}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-white/5 text-zinc-600 dark:text-zinc-400"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-black/5 dark:border-white/5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="flex items-center gap-1">
                    <FiZap className="w-3 h-3 text-emerald-500" />
                    {m.latencyMs}ms
                  </span>
                  <span>
                    {m.inputPriceToman > 0 ? (
                      <>
                        <span dir="ltr" className="inline-block">
                          {m.inputPriceToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                        </span>{' '}
                        {isFa ? 'ت / 1M' : 'IRT / 1M'}
                      </>
                    ) : isFa ? (
                      '۳,۲۰۰ ت / تصویر'
                    ) : (
                      '3,200 IRT / img'
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyId(m.apiId, m.id)}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-xl bg-zinc-100 dark:bg-white/10 text-zinc-800 dark:text-zinc-200 text-xs font-medium hover:bg-zinc-200 dark:hover:bg-white/15 transition whitespace-nowrap shrink-0"
                  >
                    {copiedId === m.id ? (
                      <FiCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <FiCopy className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{isFa ? 'کپی ID' : 'Copy ID'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartChatWithModel(m)}
                    className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition whitespace-nowrap shrink-0"
                  >
                    <FiMessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>{isFa ? 'تست چت' : 'Chat'}</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
