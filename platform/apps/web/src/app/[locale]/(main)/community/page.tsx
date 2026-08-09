'use client';

import { useTranslations } from 'next-intl';
import { Users, ChatCircle as MessageSquare, GithubLogo as Github, ArrowSquareOut as ExternalLink } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

const CHANNEL_ICONS = [Github, MessageSquare, Users];

export default function CommunityPage() {
  const t = useTranslations('community');
  const channels = t.raw('channels') as Array<{ name: string; desc: string; href: string }>;
  const guidelines = t.raw('guidelines') as string[];

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="shabnam"
    >
      {/* Channels */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('channelsTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {channels.map((ch, index) => {
            const Icon = CHANNEL_ICONS[index] ?? Github;
            return (
              <a key={ch.name} href={ch.href} className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
                <Icon className="w-6 h-6 text-purple-600 dark:text-purple-600 mb-4" />
                <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-2">{ch.name}</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{ch.desc}</p>
                <ExternalLink className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 mt-3 group-hover:text-purple-600 transition-colors" />
              </a>
            );
          })}
        </div>
      </div>

      {/* Guidelines */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('guidelinesTitle')}</h2>
        <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 space-y-4">
          {guidelines.map((rule, i) => (
            <div key={i} className="flex gap-3 items-start">
              <span className="text-purple-600 dark:text-purple-400 font-bold text-xs shrink-0 mt-0.5">{String(i + 1).padStart(2, '0')}</span>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{rule}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Open Source */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white mb-4">{t('openSourceTitle')}</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          {t('openSourceDesc')}
        </p>
      </div>
    </EnterprisePageLayout>
  );
}