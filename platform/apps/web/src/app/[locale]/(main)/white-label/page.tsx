'use client';

import { useTranslations } from 'next-intl';
import { PaintBrush as Paintbrush, Globe, Stack as Layers, GearSix as Settings } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

const CAPABILITY_ICONS = [Paintbrush, Globe, Layers, Settings];

export default function WhiteLabelPage() {
  const t = useTranslations('whiteLabel');
  const capabilities = t.raw('capabilities') as Array<{ title: string; desc: string }>;
  const howSteps = t.raw('howSteps') as string[];

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="ganjnameh"
    >
      {/* Features */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('capabilitiesTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {capabilities.map((item, index) => {
            const Icon = CAPABILITY_ICONS[index] ?? Paintbrush;
            return (
              <div key={item.title} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
                <Icon className="w-6 h-6 text-purple-600 dark:text-purple-600 mb-4" />
                <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-2">{item.title}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* How it works */}
      <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('howTitle')}</h2>
        <div className="space-y-4 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {howSteps.map((step, i) => (
            <div key={i} className="flex gap-3 items-start">
              <span className="text-purple-600 dark:text-purple-400 font-bold text-xs shrink-0 mt-0.5 font-mono">[{String(i + 1).padStart(2, '0')}]</span>
              <p>{step}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white mb-3">{t('ctaTitle')}</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          {t('ctaDesc')}
        </p>
      </div>
    </EnterprisePageLayout>
  );
}