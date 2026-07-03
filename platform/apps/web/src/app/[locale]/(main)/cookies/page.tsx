'use client';

import { Cookie, GearSix as Settings, ChartBar as BarChart3, Shield } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function CookiesPage() {
  const cookieTypes = [
    {
      icon: Shield,
      name: 'Strictly Necessary',
      required: true,
      description: 'Core cookies required for authentication, session management, and security. These cannot be disabled as the platform cannot function without them.',
      examples: ['Session token (HTTP-only)', 'CSRF protection token', 'Load balancer affinity cookie'],
    },
    {
      icon: Settings,
      name: 'Functional',
      required: false,
      description: 'Cookies that remember your preferences and settings to provide a personalized experience. Disabling these may affect certain features.',
      examples: ['Theme preference (dark/light)', 'Language and locale settings', 'Recently viewed products'],
    },
    {
      icon: BarChart3,
      name: 'Analytics',
      required: false,
      description: 'First-party analytics cookies that help us understand how the platform is used. We do not use third-party analytics or advertising trackers.',
      examples: ['Page view tracking (anonymized)', 'Feature usage metrics', 'Performance timing data'],
    },
    {
      icon: Cookie,
      name: 'Marketing',
      required: false,
      description: 'PixelStack does not use marketing or advertising cookies. We believe in privacy-first commerce without behavioral tracking.',
      examples: ['None — PixelStack does not deploy marketing cookies'],
    },
  ];

  return (
    <EnterprisePageLayout
      tag="// COOKIES"
      title="Cookie"
      highlight="Policy"
      subtitle="Transparent information about how PixelStack uses cookies. We collect only what is strictly necessary."
    >
      {/* What are cookies */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">What Are Cookies?</h2>
        <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed border-l-2 border-purple-200 dark:border-purple-900/30 pl-6">
          Cookies are small text files stored on your device when you visit a website. They help the platform remember your actions and preferences over time, so you do not have to re-enter them each time you visit.
        </div>
      </div>

      {/* Cookie types */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Cookie Categories</h2>
        <div className="space-y-4">
          {cookieTypes.map((type) => (
            <div key={type.name} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
              <div className="flex items-start gap-3 mb-3">
                <type.icon className="w-5 h-5 text-purple-600 dark:text-purple-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white flex items-center gap-2">
                    {type.name}
                    {type.required && (
                      <span className="text-[10px] px-2 py-0.5 bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400 rounded-full font-bold">Required</span>
                    )}
                  </h3>
                </div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mb-3">{type.description}</p>
              <div className="bg-gray-50 dark:bg-[#050505] p-3 rounded-lg">
                <p className="text-[10px] font-bold uppercase text-gray-400 dark:text-gray-600 mb-2">Examples</p>
                <ul className="space-y-1">
                  {type.examples.map((ex, i) => (
                    <li key={i} className="text-xs text-gray-500 dark:text-gray-500 font-mono flex items-center gap-2">
                      <span className="text-purple-400">•</span> {ex}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Managing cookies */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Managing Cookies</h2>
        <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed border-l-2 border-purple-200 dark:border-purple-900/30 pl-6 space-y-3">
          <p>
            You can control cookie preferences through your browser settings. Most browsers allow you to block or delete cookies. However, blocking strictly necessary cookies will prevent the platform from functioning correctly.
          </p>
          <p>
            Browser-specific instructions:
          </p>
          <ul className="space-y-1 text-xs">
            <li><span className="text-purple-600 dark:text-purple-400 font-bold">Chrome:</span> Settings → Privacy and Security → Cookies</li>
            <li><span className="text-purple-600 dark:text-purple-400 font-bold">Firefox:</span> Settings → Privacy & Security → Cookies and Site Data</li>
            <li><span className="text-purple-600 dark:text-purple-400 font-bold">Safari:</span> Preferences → Privacy → Manage Website Data</li>
            <li><span className="text-purple-600 dark:text-purple-400 font-bold">Edge:</span> Settings → Privacy → Cookies and site permissions</li>
          </ul>
        </div>
      </div>

      {/* Changes */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white mb-3">Changes to This Policy</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
          We may update this Cookie Policy from time to time. Any changes will be reflected on this page with an updated effective date. Significant changes will be communicated through platform notifications.
        </p>
      </div>
    </EnterprisePageLayout>
  );
}
