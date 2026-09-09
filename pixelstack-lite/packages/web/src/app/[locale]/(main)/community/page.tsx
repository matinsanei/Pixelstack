'use client';

import { UsersIcon as Users, ExternalLinkIcon as ExternalLink } from '@/shared/ui/Icons';
const MessageSquare = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M216,48H40A16,16,0,0,0,24,64V224a15.85,15.85,0,0,0,9.24,14.5A16.13,16.13,0,0,0,40,240a15.89,15.89,0,0,0,10.25-3.78.69.69,0,0,0,.13-.11L82.5,208H216a16,16,0,0,0,16-16V64A16,16,0,0,0,216,48ZM40,224ZM216,192H82.5a16,16,0,0,0-10.25,3.78.69.69,0,0,0-.13.11L40,224V64H216Z" /></svg>
);
const Github = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M128,24A104,104,0,0,0,95,226.54c5.2,1,7.11-2.25,7.11-5s-.09-10.7-.14-20c-29,6.3-35.08-12.87-35.08-12.87-4.73-12-11.55-15.22-11.55-15.22-9.44-6.45.71-6.32.71-6.32,10.45.74,15.95,10.74,15.95,10.74,9.28,15.92,24.36,11.32,30.3,8.66a22.28,22.28,0,0,1,6.6-14C85.55,169.86,60.82,160.05,60.82,118.81a42.06,42.06,0,0,1,11.21-29.21c-1.12-2.75-4.86-13.82,1.07-28.79,0,0,9.14-2.93,30,11.19a104.37,104.37,0,0,1,54.8,0c20.84-14.12,30-11.19,30-11.19,5.95,15,2.2,26,1.08,28.8A42.11,42.11,0,0,1,200.1,118.82c0,41.34-24.78,51-48.42,53.6,3.61,3.12,6.83,9.25,6.83,18.66,0,13.48-.12,24.33-.12,27.63,0,2.77,1.88,6,7.17,5A104,104,0,0,0,128,24Z" /></svg>
);
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function CommunityPage() {
  return (
    <EnterprisePageLayout
      tag="// COMMUNITY"
      title="Join The"
      highlight="Network"
      subtitle="Connect with developers, share knowledge, and collaborate on building the future of edge-first commerce infrastructure."
    >
      {/* Channels */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Channels</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Github, name: 'GitHub', desc: 'Source code, issues, and pull requests', href: '#' },
            { icon: MessageSquare, name: 'Discord', desc: 'Real-time discussion and support', href: '#' },
            { icon: Users, name: 'Forum', desc: 'Deep technical discussions and RFCs', href: '#' },
          ].map((ch) => (
            <a key={ch.name} href={ch.href} className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
              <ch.icon className="w-6 h-6 text-purple-600 dark:text-purple-600 mb-4" />
              <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-2">{ch.name}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{ch.desc}</p>
              <ExternalLink className="w-3.5 h-3.5 text-gray-400 dark:text-gray-600 mt-3 group-hover:text-purple-600 transition-colors" />
            </a>
          ))}
        </div>
      </div>

      {/* Guidelines */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Community Guidelines</h2>
        <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 space-y-4">
          {[
            'Be respectful and constructive in all interactions.',
            'Share knowledge openly — the ecosystem grows when everyone contributes.',
            'Report security vulnerabilities privately via the Security page.',
            'No spam, self-promotion, or off-topic discussions in support channels.',
            'Follow the PixelStack Code of Conduct at all times.',
          ].map((rule, i) => (
            <div key={i} className="flex gap-3 items-start">
              <span className="text-purple-600 dark:text-purple-400 font-bold text-xs shrink-0 mt-0.5">{String(i + 1).padStart(2, '0')}</span>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{rule}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Open Source */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white mb-4">Open Source Commitment</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          PixelStack is built on open standards and contributes back to the ecosystem. We believe in transparency, reproducibility, and community-driven innovation. Core infrastructure components are developed with the community in mind.
        </p>
      </div>
    </EnterprisePageLayout>
  );
}
