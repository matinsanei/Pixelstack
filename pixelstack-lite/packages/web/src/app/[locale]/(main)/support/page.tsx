'use client';

import { ClockIcon as Clock, EnvelopeIcon as Mail, FileTextIcon as FileText } from '@/shared/ui/Icons';

// Inline SVG icons for support page
const Headphones = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M201.89,54.66A103.43,103.43,0,0,0,128.79,24H128A104,104,0,0,0,24,128v56a24,24,0,0,0,24,24H64a24,24,0,0,0,24-24V144a24,24,0,0,0-24-24H40.36A88.12,88.12,0,0,1,128,40h.54A87.67,87.67,0,0,1,215.14,120H192a24,24,0,0,0-24,24v40a24,24,0,0,0,24,24h16a24,24,0,0,0,24-24V128A103.41,103.41,0,0,0,201.89,54.66Z" /></svg>
);
const MessageSquare = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M216,48H40A16,16,0,0,0,24,64V224a15.85,15.85,0,0,0,9.24,14.5A16.13,16.13,0,0,0,40,240a15.89,15.89,0,0,0,10.25-3.78.69.69,0,0,0,.13-.11L82.5,208H216a16,16,0,0,0,16-16V64A16,16,0,0,0,216,48ZM40,224ZM216,192H82.5a16,16,0,0,0-10.25,3.78.69.69,0,0,0-.13.11L40,224V64H216Z" /></svg>
);
const Zap = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L56.45,134.3A8,8,0,0,1,50,121.54l112-120a8,8,0,0,1,13.69,7L160.66,101.87l46.37,31.83A8,8,0,0,1,213.85,125.46Z" /></svg>
);
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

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
          <a href="mailto:support@pixelstack.cloud" className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
            <Mail className="w-5 h-5 text-purple-600 mb-3" />
            <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">Email</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">support@pixelstack.cloud</p>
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
