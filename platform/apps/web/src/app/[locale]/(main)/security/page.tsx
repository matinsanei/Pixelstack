'use client';

import { useTranslations } from 'next-intl';
import { Shield, Lock, Eye, Bug, Key, HardDrive as Server } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { DOMAIN_NAME } from '@/config/domains';

const securityEmail = process.env.NEXT_PUBLIC_SECURITY_EMAIL || `security@${DOMAIN_NAME}`;

const PRINCIPLE_ICONS = [Shield, Lock, Eye, Bug, Key, Server];

export default function SecurityPage() {
  const t = useTranslations('security');
  const principles = t.raw('principles') as Array<{ title: string; desc: string }>;
  const compliance = t.raw('compliance') as Array<{ label: string; status: string }>;

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="vazirmatn"
    >
      {/* Security principles */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('principlesTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {principles.map((item, index) => {
            const Icon = PRINCIPLE_ICONS[index] ?? Shield;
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

      {/* Reporting */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('reportTitle')}</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          {t('reportDesc')}
        </p>
        <div className="bg-white dark:bg-[#050505] border border-gray-200 dark:border-white/5 p-4 font-mono text-xs">
          <span className="text-purple-600 dark:text-purple-400">{securityEmail}</span>
          <span className="text-gray-400 dark:text-gray-600 ml-4">{t('pgpNote')}</span>
        </div>
      </div>

      {/* Compliance */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('complianceTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {compliance.map((c) => (
            <div key={c.label} className="flex items-center justify-between bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 px-5 py-4">
              <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{c.label}</span>
              <span className="text-xs font-bold text-green-600 dark:text-green-400 px-2.5 py-1 bg-green-50 dark:bg-green-900/10 rounded-full">{c.status}</span>
            </div>
          ))}
        </div>
      </div>
    </EnterprisePageLayout>
  );
}