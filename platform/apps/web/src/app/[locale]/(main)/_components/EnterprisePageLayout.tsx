'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from '@phosphor-icons/react';
import { useTranslations } from 'next-intl';

interface EnterprisePageLayoutProps {
  tag: string;
  title: string;
  highlight?: string;
  subtitle: string;
  children: React.ReactNode;
  headingFont?: 'vazirmatn' | 'vazirmatn-bold' | 'shabnam' | 'ganjnameh';
}

const HEADING_FONT_CLASS: Record<string, string> = {
  vazirmatn: 'font-headings-vazirmatn',
  'vazirmatn-bold': 'font-headings-vazirmatn-bold',
  shabnam: 'font-headings-shabnam',
  ganjnameh: 'font-headings-ganjnameh',
};

export default function EnterprisePageLayout({ tag, title, highlight, subtitle, children, headingFont }: EnterprisePageLayoutProps) {
  const t = useTranslations('needHelp');
  const headingClass = headingFont ? HEADING_FONT_CLASS[headingFont] : '';

  return (
    <main className={`relative min-h-screen bg-gray-50 dark:bg-[#050505] text-gray-800 dark:text-gray-200 selection:bg-purple-600 selection:text-white overflow-hidden ${headingClass}`}>

      {/* Background pattern */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
          style={{
            backgroundImage: 'radial-gradient(#000 1px, transparent 1px)',
            backgroundSize: '32px 32px'
          }}
        />
        <div className="absolute top-0 w-full h-[40vh] bg-gradient-to-b from-purple-100/30 to-transparent dark:from-purple-900/5 dark:to-transparent blur-3xl" />
      </div>

      {/* Hero */}
      <section className="relative z-10 pt-32 pb-16 px-4 sm:px-8 lg:px-24">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-50 dark:bg-white/5 border border-purple-200 dark:border-white/10 backdrop-blur-sm text-xs font-bold tracking-widest uppercase text-purple-600 dark:text-purple-400 mb-4 shadow-[0_0_15px_rgba(124,58,237,0.08)] dark:shadow-[0_0_15px_rgba(124,58,237,0.15)] font-mono">
            {tag}
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black uppercase tracking-tighter leading-[0.9] text-gray-900 dark:text-white">
            {title}{' '}
            {highlight && (
              <span className="text-transparent bg-clip-text bg-gradient-to-r rtl:bg-gradient-to-l from-purple-600 to-purple-400 dark:from-purple-400 dark:to-gray-600">
                {highlight}
              </span>
            )}
          </h1>

          <p className="text-gray-500 dark:text-gray-500 text-sm sm:text-base max-w-2xl font-bold mt-4">
            {subtitle}
          </p>
        </div>
      </section>

      {/* Divider */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 lg:px-24">
        <div className="h-px bg-gradient-to-r rtl:bg-gradient-to-l from-purple-200 dark:from-purple-900/50 via-purple-300 dark:via-purple-800/30 to-transparent" />
      </div>

      {/* Content */}
      <section className="relative z-10 py-16 px-4 sm:px-8 lg:px-24">
        <div className="max-w-5xl mx-auto space-y-12">
          {children}
        </div>
      </section>

      {/* Footer CTA */}
      <section className="relative z-10 bg-purple-600 text-white py-12 px-4 border-t-2 border-purple-700 dark:border-black">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">{t('title')}</h2>
            <p className="text-sm font-bold text-purple-200 mt-1">{t('subtitle')}</p>
          </div>
          <Link href="/support" className="bg-[#050505] text-white px-6 py-3 text-xs font-black uppercase tracking-widest hover:bg-white hover:text-black transition-colors flex items-center gap-3 border border-black">
            {t('contactSupport')} <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
