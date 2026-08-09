'use client';

import { useTranslations } from 'next-intl';
import { Envelope as Mail, ChatCircle as MessageSquare, Clock, FileText, Lightning as Zap } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { DOMAIN_NAME } from '@/config/domains';

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || `support@${DOMAIN_NAME}`;

const TIER_ICONS = [Zap, Clock, FileText];

export default function SupportPage() {
  const t = useTranslations('support');
  const tiers = t.raw('tiers') as Array<{ tier: string; sla: string; desc: string; color: string }>;
  const beforeItems = t.raw('beforeItems') as string[];

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="shabnam"
    >
      {/* Support tiers */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('tiersTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {tiers.map((item, index) => {
            const Icon = TIER_ICONS[index] ?? Zap;
            return (
              <div key={item.tier} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
                <Icon className={`w-6 h-6 ${item.color} mb-4`} />
                <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">{item.tier}</h3>
                <p className="text-xs text-purple-600 dark:text-purple-400 font-bold mb-3">SLA: {item.sla}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Contact */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('contactTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <a href={`mailto:${supportEmail}`} className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
            <Mail className="w-6 h-6 text-purple-500 mb-4" />
            <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{t('emailTitle')}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">{supportEmail}</p>
          </a>
          <a href="#" className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
            <MessageSquare className="w-5 h-5 text-purple-600 mb-3" />
            <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">{t('chatTitle')}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">{t('chatDesc')}</p>
          </a>
        </div>
      </div>

      {/* Before you contact */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('beforeTitle')}</h2>
        <ul className="space-y-3 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {beforeItems.map((item, i) => (
            <li key={i} className="flex gap-2"><span className="text-purple-600 dark:text-purple-400 font-bold">&gt;</span> {item}</li>
          ))}
        </ul>
      </div>
    </EnterprisePageLayout>
  );
}