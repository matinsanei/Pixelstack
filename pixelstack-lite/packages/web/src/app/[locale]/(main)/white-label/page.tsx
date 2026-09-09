'use client';

import { GlobeIcon as Globe } from '@/shared/ui/Icons';
const Paintbrush = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M221.73,34.28A64.12,64.12,0,0,0,131.14,33.5C92.21,72.48,47.88,142.12,42,151.78a8,8,0,0,0,1.3,9.54L68,186a24,24,0,0,0-13.68,18.4,24.1,24.1,0,0,0,6.09,19.34C64.63,228.16,77.58,232,96,232c25,0,45.41-13.67,52-32a24,24,0,0,0-3-22l24.69-24.69c9.66-5.88,79.3-50.21,118.28-89.14A64.12,64.12,0,0,0,221.73,34.28Zm-33.82,78-18.73,18.72a8,8,0,0,0-2.34,5.66c0,8.73-10.19,16.51-24.3,20a76.4,76.4,0,0,1-18.79,2.37c-9.1,0-15.11-2.12-17.88-6.31a8,8,0,0,0-1.87-2l-36-36a8,8,0,0,0-2-1.87c-4.19-2.77-6.31-8.78-6.31-17.88a76.4,76.4,0,0,1,2.37-18.79c3.48-14.11,11.26-24.3,20-24.3a8,8,0,0,0,5.66-2.34l18.72-18.73a48,48,0,0,1,67.88,67.88v0h0ZM136,204c-5,14-22,23-40,11.39C104.75,210,111.41,202.93,115.3,197h8.21c10,0,16.49-16.14,7-24a8.21,8.21,0,0,0-1.74-1.2l-33.82-19c2.18-3.08,4.72-6.52,7.52-10.15L150.31,190.5C146.68,193.3,143.24,195.84,140.16,198Z" /></svg>
);
const Settings = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm112.55-52.66a98.24,98.24,0,0,0-5.32-19.49l22.42-16.71a8,8,0,0,0,2.15-10.45l-19.16-33.19a8,8,0,0,0-10-3.32L204.38,34.82a101,101,0,0,0-17.1-12L183.47,3a8,8,0,0,0-7.85-6.52H137.3a8,8,0,0,0-7.85,6.52L125.64,22.84a101,101,0,0,0-17.1,12L82.16,24.18a8,8,0,0,0-10,3.32L53,60.69a8,8,0,0,0,2.15,10.45L77.61,87.85a98.24,98.24,0,0,0-5.32,19.49L15.35,116a8,8,0,0,0-6.19,7.76v38.32a8,8,0,0,0,6.19,7.76l56.88,8.69a98.24,98.24,0,0,0,5.32,19.49L55.13,214.73a8,8,0,0,0-2.15,10.45l19.2,33.19a8,8,0,0,0,10,3.32l26.25-10.64a101,101,0,0,0,17.1,12l3.81,19.82A8,8,0,0,0,137.3,289.4h38.32a8,8,0,0,0,7.85-6.52L187.27,263a101,101,0,0,0,17.1-12l26.25,10.64a8,8,0,0,0,10-3.32l19.16-33.19a8,8,0,0,0-2.15-10.45l-22.42-16.71a98.24,98.24,0,0,0,5.32-19.49l56.55-8.69a8,8,0,0,0,6.19-7.76V123.76A8,8,0,0,0,240.55,107.34Zm-10.15,31-52.68,8.05a8,8,0,0,0-6.6,6c-1.47,6-3.48,11.83-6,17.26a8,8,0,0,0,.79,8.51l31.57,23.53L184,215.1l-24.5-9.93a8,8,0,0,0-8.52,2.06c-4.48,4.52-9.45,8.44-14.79,11.66a8,8,0,0,0-4,7.49L128.66,279.4H103.35l-3.53-18.42a8,8,0,0,0-4-7.49c-5.34-3.21-10.32-7.14-14.79-11.66a8,8,0,0,0-8.52-2.06l-24.5,9.93L34.52,236.75l31.57-23.53a8,8,0,0,0,.79-8.51c-2.48-5.43-4.49-11.3-6-17.26a8,8,0,0,0-6.6-6L3.6,173.41V112.59l52.68-8.05a8,8,0,0,0,6.6-6c1.47-6,3.48-11.83,6-17.26a8,8,0,0,0-.79-8.51L36.52,49.25,49.52,26.9l24.5,9.93a8,8,0,0,0,8.52-2.06c4.48-4.52,9.45-8.44,14.79-11.66a8,8,0,0,0,4-7.49L105.35,2.6h25.31l3.53,18.42a8,8,0,0,0,4,7.49c5.34,3.22,10.32,7.14,14.79,11.66a8,8,0,0,0,8.52,2.06l24.5-9.93,13,22.35-31.57,23.53a8,8,0,0,0-.79,8.51c2.48,5.43,4.49,11.3,6,17.26a8,8,0,0,0,6.6,6l49.08,8.05Z" /></svg>
);
const Layers = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M239.19,103.22a8.07,8.07,0,0,0-6.84-2.88L134.4,124.9h-12.8L23.65,100.34a7.92,7.92,0,0,0-9,12.2l104.75,77a16,16,0,0,0,17.24,0l104.75-77A7.92,7.92,0,0,0,239.19,103.22Zm-24.54,42.44L230.12,157a16,16,0,0,1-19,25.68l-37-27.18ZM119.5,88h17.9L230.12,30a16,16,0,0,0-19-25.68l-37,27.18Z,M128,154.54L18.48,74l109.52-80.52L237.52,74ZM237.52,182l-109.52,80.52L18.48,182a16,16,0,0,1,19-25.68l90.52,66.52,90.52-66.52a16,16,0,0,1,19,25.68Z" /></svg>
);
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function WhiteLabelPage() {
  return (
    <EnterprisePageLayout
      tag="// WHITE LABEL"
      title="Enterprise"
      highlight="White Label"
      subtitle="Deploy PixelStack under your own brand. Full visual and structural customization with enterprise-grade isolation."
    >
      {/* Features */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Capabilities</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { icon: Paintbrush, title: 'Full Brand Customization', desc: 'Custom domain, logo, colors, typography, and email templates. Your brand, our engine.' },
            { icon: Globe, title: 'Multi-Domain Support', desc: 'Run multiple branded storefronts from a single PixelStack instance with shared backend.' },
            { icon: Layers, title: 'Component Isolation', desc: 'Each brand operates in complete structural isolation. No cross-contamination of data or state.' },
            { icon: Settings, title: 'Admin Dashboard', desc: 'Dedicated white-label management panel for configuring brand-specific settings at scale.' },
          ].map((item) => (
            <div key={item.title} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
              <item.icon className="w-6 h-6 text-purple-600 dark:text-purple-600 mb-4" />
              <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-2">{item.title}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* How it works */}
      <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">How It Works</h2>
        <div className="space-y-4 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {[
            'Provision a new brand workspace through the admin dashboard.',
            'Configure domain, theme, and brand assets via the visual editor.',
            'Each brand receives an isolated database namespace and API key.',
            'Deploy to production with zero-downtime blue-green deployment.',
            'Manage all brands from a single unified control plane.',
          ].map((step, i) => (
            <div key={i} className="flex gap-3 items-start">
              <span className="text-purple-600 dark:text-purple-400 font-bold text-xs shrink-0 mt-0.5 font-mono">[{String(i + 1).padStart(2, '0')}]</span>
              <p>{step}</p>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white mb-3">Interested in White Label?</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          White Label is available for Enterprise licensees. Contact our sales team to discuss your requirements and receive a custom deployment plan.
        </p>
      </div>
    </EnterprisePageLayout>
  );
}
