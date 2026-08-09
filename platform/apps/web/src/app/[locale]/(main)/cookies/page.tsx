'use client';

import { useTranslations } from 'next-intl';
import { Cookie, GearSix as Settings, ChartBar as BarChart3, Shield } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

const TYPE_ICONS = [Shield, Settings, BarChart3, Cookie];

export default function CookiesPage() {
  const t = useTranslations('cookiesPolicy');
  const types = t.raw('types') as Array<{ name: string; required: boolean; description: string; examples: string[] }>;
  const browsers = t.raw('browsers') as Array<{ name: string; path: string }>;

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="vazirmatn-bold"
    >
      {/* What are cookies */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('whatTitle')}</h2>
        <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed border-l-2 border-purple-200 dark:border-purple-900/30 pl-6">
          {t('whatDesc')}
        </div>
      </div>

      {/* Cookie types */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('categoriesTitle')}</h2>
        <div className="space-y-4">
          {types.map((type) => {
            const Icon = TYPE_ICONS[types.indexOf(type)] ?? Cookie;
            return (
              <div key={type.name} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
                <div className="flex items-start gap-3 mb-3">
                  <Icon className="w-5 h-5 text-purple-600 dark:text-purple-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white flex items-center gap-2">
                      {type.name}
                      {type.required && (
                        <span className="text-[10px] px-2 py-0.5 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-full font-bold">{t('requiredBadge')}</span>
                      )}
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-3">{type.description}</p>
                <div className="bg-gray-50 dark:bg-[#050505] p-3 rounded-lg">
                  <p className="text-[10px] font-bold uppercase text-gray-400 dark:text-gray-600 mb-2">{t('examplesLabel')}</p>
                  <ul className="space-y-1">
                    {type.examples.map((ex, i) => (
                      <li key={i} className="text-xs text-gray-500 dark:text-gray-500 font-mono flex items-center gap-2">
                        <span className="text-purple-400">•</span> {ex}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Managing cookies */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('managingTitle')}</h2>
        <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed border-l-2 border-purple-200 dark:border-purple-900/30 pl-6 space-y-3">
          <p>{t('managingDesc')}</p>
          <p>{t('browserGenLabel')}</p>
          <ul className="space-y-1 text-xs">
            {browsers.map((b) => (
              <li key={b.name}><span className="text-purple-600 dark:text-purple-400 font-bold">{b.name}:</span> {b.path}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Changes */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white mb-3">{t('changesTitle')}</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
          {t('changesDesc')}
        </p>
      </div>
    </EnterprisePageLayout>
  );
}