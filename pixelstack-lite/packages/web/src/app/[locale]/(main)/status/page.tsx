'use client';

import { useTranslations } from 'next-intl';
import { CheckCircleIcon as CheckCircle2, AlertCircleIcon as AlertTriangle, XIcon } from '@/shared/ui/Icons';
const XCircle = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm37.66,130.34a8,8,0,0,1-11.32,11.32L128,139.31l-26.34,26.35a8,8,0,0,1-11.32-11.32L116.69,128,90.34,101.66a8,8,0,0,1,11.32-11.32L128,116.69l26.34-26.35a8,8,0,0,1,11.32,11.32L139.31,128Z" /></svg>
);
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function StatusPage() {
  const t = useTranslations('status');
  const tc = useTranslations('common');

  const services = [
    { name: t('apiGateway'), status: 'operational', latency: '12ms' },
    { name: t('cmsService'), status: 'operational', latency: '8ms' },
    { name: t('commerceEngine'), status: 'operational', latency: '15ms' },
    { name: t('mediaCDN'), status: 'operational', latency: '4ms' },
    { name: t('authService'), status: 'operational', latency: '6ms' },
    { name: t('searchIndex'), status: 'operational', latency: '22ms' },
    { name: t('artemisRuntime'), status: 'operational', latency: '3ms' },
    { name: t('databaseCluster'), status: 'operational', latency: '2ms' },
  ];

  const incidents: Array<{ date: string; title: string; status: 'resolved' | 'monitoring' | 'investigating'; duration: string }> = [
    { date: '2026-06-15', title: 'Elevated API latency in EU region', status: 'resolved', duration: '47 min' },
    { date: '2026-05-28', title: 'Scheduled maintenance — database migration', status: 'resolved', duration: '15 min' },
    { date: '2026-04-12', title: t('cdnDelay'), status: 'resolved', duration: '23 min' },
  ];

  const statusColors = {
    operational: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/10', label: tc('operational') },
    resolved: { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/10', label: tc('resolved') },
    monitoring: { icon: AlertTriangle, color: 'text-yellow-500', bg: 'bg-yellow-50 dark:bg-yellow-900/10', label: tc('monitoring') },
    investigating: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/10', label: tc('investigating') },
  };

  return (
    <EnterprisePageLayout
      tag="// STATUS"
      title="System"
      highlight="Status"
      subtitle="Real-time operational status of all PixelStack infrastructure components."
    >
      {/* Overall status */}
      <div className="bg-green-50 dark:bg-[#0a0a0a] border border-green-200 dark:border-green-900/30 p-6 flex items-center gap-4">
        <CheckCircle2 className="w-6 h-6 text-green-500 shrink-0" />
        <div>
          <h3 className="text-sm font-black uppercase text-green-700 dark:text-green-400">All Systems Operational</h3>
          <p className="text-xs text-green-600 dark:text-green-500 mt-1">Last checked: {new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC</p>
        </div>
      </div>

      {/* Services */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('services')}</h2>
        <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 divide-y divide-gray-100 dark:divide-white/5">
          {services.map((s) => {
            const st = statusColors[s.status as keyof typeof statusColors];
            return (
              <div key={s.name} className="flex items-center justify-between px-6 py-4">
                <span className="text-sm font-bold text-gray-800 dark:text-gray-200">{s.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-400 dark:text-gray-600 font-mono">{s.latency}</span>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-full ${st.bg} ${st.color}`}>
                    <st.icon className="w-3 h-3" />
                    {st.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent incidents */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('recentIncidents')}</h2>
        <div className="space-y-3">
          {incidents.map((inc, i) => {
            const st = statusColors[inc.status];
            return (
              <div key={i} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white">{inc.title}</h3>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-full ${st.bg} ${st.color} w-fit`}>
                    <st.icon className="w-3 h-3" />
                    {st.label}
                  </span>
                </div>
                <div className="flex gap-4 text-xs text-gray-500 dark:text-gray-500">
                  <span>{inc.date}</span>
                  <span>Duration: {inc.duration}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </EnterprisePageLayout>
  );
}
