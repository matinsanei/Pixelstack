'use client';

import { useTranslations } from 'next-intl';
import { FileText, ArrowSquareOut as ExternalLink } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function LicensePage() {
  const t = useTranslations('license');
  const sections = t.raw('sections') as Array<{ title: string; content: string }>;
  const summaryItems = t.raw('summaryItems') as Array<{ label: string; value: string }>;

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="vazirmatn"
    >
      <div className="text-xs text-gray-500 dark:text-gray-600 font-bold mb-8">
        {t('version')}
      </div>

      {/* Quick summary */}
      <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 space-y-3">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-purple-600" />
          {t('summaryTitle')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {summaryItems.map((item) => (
            <div key={item.label} className="space-y-1">
              <span className="text-gray-400 dark:text-gray-600 font-bold uppercase">{item.label}</span>
              <p className="text-gray-800 dark:text-gray-200 font-bold">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Full license text */}
      <div className="space-y-12">
        {sections.map((s) => (
          <div key={s.title} className="space-y-4">
            <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{s.title}</h2>
            <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line border-l-2 border-purple-200 dark:border-purple-900/30 pl-6">
              {s.content}
            </div>
          </div>
        ))}
      </div>

      {/* Contact */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-3">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('contactTitle')}</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">{t('contactDesc')}</p>
        <div className="font-mono text-xs">
          <p className="text-gray-800 dark:text-gray-200">Matin Sanei</p>
          <a href="mailto:saneimatin33@gmail.com" className="text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 mt-1">
            saneimatin33@gmail.com <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </EnterprisePageLayout>
  );
}