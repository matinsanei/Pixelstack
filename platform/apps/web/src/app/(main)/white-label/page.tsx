'use client';

import { PaintBrush as Paintbrush, Globe, Stack as Layers, GearSix as Settings } from '@phosphor-icons/react';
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
