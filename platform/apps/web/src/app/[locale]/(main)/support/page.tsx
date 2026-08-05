'use client';

import { Headphones, Envelope as Mail, ChatCircle as MessageSquare, Clock, FileText, Lightning as Zap } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { DOMAIN_NAME } from '@/config/domains';

const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || `support@${DOMAIN_NAME}`;

export default function SupportPage() {
  return (
    <EnterprisePageLayout
      tag="// SUPPORT"
      title="Enterprise"
      highlight="Support"
      subtitle="Dedicated technical support for PixelStack licensees. Our engineering team is available to resolve issues and optimize your deployment."
    >
      {/* Support tiers */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Support Tiers</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { icon: Zap, tier: 'Critical', sla: '< 2 hours', desc: 'System-down incidents, data integrity issues, and security vulnerabilities.', color: 'text-red-500' },
            { icon: Clock, tier: 'Standard', sla: '< 24 hours', desc: 'Configuration issues, integration questions, and deployment guidance.', color: 'text-yellow-500' },
            { icon: FileText, tier: 'Advisory', sla: '< 72 hours', desc: 'Feature requests, optimization recommendations, and architectural reviews.', color: 'text-purple-600' },
          ].map((item) => (
            <div key={item.tier} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
              <item.icon className={`w-6 h-6 ${item.color} mb-4`} />
              <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">{item.tier}</h3>
              <p className="text-xs text-purple-600 dark:text-purple-400 font-bold mb-3">SLA: {item.sla}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Contact */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Contact</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
<a href={`mailto:${supportEmail}`} className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
      <Mail className="w-6 h-6 text-purple-500 mb-4" />
      <h3 className="font-semibold text-gray-900 dark:text-white mb-1">Email Support</h3>
      <p className="text-xs text-gray-500 dark:text-gray-400">{supportEmail}</p>
          </a>
          <a href="#" className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
            <MessageSquare className="w-5 h-5 text-purple-600 mb-3" />
            <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">Live Chat</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">Available for critical-tier issues</p>
          </a>
        </div>
      </div>

      {/* Before you contact */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">Before You Contact Us</h2>
        <ul className="space-y-3 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          <li className="flex gap-2"><span className="text-purple-600 dark:text-purple-400 font-bold">&gt;</span> Check the FAQ for common questions and solutions.</li>
          <li className="flex gap-2"><span className="text-purple-600 dark:text-purple-400 font-bold">&gt;</span> Review system status to ensure no ongoing incidents.</li>
          <li className="flex gap-2"><span className="text-purple-600 dark:text-purple-400 font-bold">&gt;</span> Include your license ID, environment details, and reproduction steps.</li>
          <li className="flex gap-2"><span className="text-purple-600 dark:text-purple-400 font-bold">&gt;</span> For security issues, use the dedicated Security page instead.</li>
        </ul>
      </div>
    </EnterprisePageLayout>
  );
}
