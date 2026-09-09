'use client';

import { ShieldIcon as Shield } from '@/shared/ui/Icons';
const Cookie = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M215.11,94.2a123,123,0,0,1,2,22c0,61.86-50.14,112-112,112S13.11,178.06,13.11,116.2a122.9,122.9,0,0,1,22-72.33,8,8,0,0,1,10.22-3.1C85,57.7,126.78,39,126.3,10.21a8,8,0,0,1,11.38-7.85C193.36,25.86,227.13,81.42,215.11,94.2ZM145.47,40.11A99,99,0,0,0,92.51,68.9,8,8,0,0,1,85,71.07a8.55,8.55,0,0,1-3.6-1,69.58,69.58,0,0,0-50,8.74,106.39,106.39,0,0,0-2.31,37.38C26.14,142,43,158,69.11,158c3.27,0,6.6-0.19,10-0.58A63.85,63.85,0,0,1,130,210.66a108.6,108.6,0,0,0,80.7-74C183.18,124,151.72,94,145.47,40.11ZM165.11,148.2a12,12,0,1,0-12-12A12,12,0,0,0,165.11,148.2Zm-84,40a12,12,0,1,0-12-12A12,12,0,0,0,81.11,188.2Zm40-60a16,16,0,1,0-16-16A16,16,0,0,0,121.11,128.2Z" /></svg>
);
const Settings = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm112.55-52.66a98.24,98.24,0,0,0-5.32-19.49l22.42-16.71a8,8,0,0,0,2.15-10.45l-19.16-33.19a8,8,0,0,0-10-3.32L204.38,34.82a101,101,0,0,0-17.1-12L183.47,3a8,8,0,0,0-7.85-6.52H137.3a8,8,0,0,0-7.85,6.52L125.64,22.84a101,101,0,0,0-17.1,12L82.16,24.18a8,8,0,0,0-10,3.32L53,60.69a8,8,0,0,0,2.15,10.45L77.61,87.85a98.24,98.24,0,0,0-5.32,19.49L15.35,116a8,8,0,0,0-6.19,7.76v38.32a8,8,0,0,0,6.19,7.76l56.88,8.69a98.24,98.24,0,0,0,5.32,19.49L55.13,214.73a8,8,0,0,0-2.15,10.45l19.2,33.19a8,8,0,0,0,10,3.32l26.25-10.64a101,101,0,0,0,17.1,12l3.81,19.82A8,8,0,0,0,137.3,289.4h38.32a8,8,0,0,0,7.85-6.52L187.27,263a101,101,0,0,0,17.1-12l26.25,10.64a8,8,0,0,0,10-3.32l19.16-33.19a8,8,0,0,0-2.15-10.45l-22.42-16.71a98.24,98.24,0,0,0,5.32-19.49l56.55-8.69a8,8,0,0,0,6.19-7.76V123.76A8,8,0,0,0,240.55,107.34Zm-10.15,31-52.68,8.05a8,8,0,0,0-6.6,6c-1.47,6-3.48,11.83-6,17.26a8,8,0,0,0,.79,8.51l31.57,23.53L184,215.1l-24.5-9.93a8,8,0,0,0-8.52,2.06c-4.48,4.52-9.45,8.44-14.79,11.66a8,8,0,0,0-4,7.49L128.66,279.4H103.35l-3.53-18.42a8,8,0,0,0-4-7.49c-5.34-3.21-10.32-7.14-14.79-11.66a8,8,0,0,0-8.52-2.06l-24.5,9.93L34.52,236.75l31.57-23.53a8,8,0,0,0,.79-8.51c-2.48-5.43-4.49-11.3-6-17.26a8,8,0,0,0-6.6-6L3.6,173.41V112.59l52.68-8.05a8,8,0,0,0,6.6-6c1.47-6,3.48-11.83,6-17.26a8,8,0,0,0-.79-8.51L36.52,49.25,49.52,26.9l24.5,9.93a8,8,0,0,0,8.52-2.06c4.48-4.52,9.45-8.44,14.79-11.66a8,8,0,0,0,4-7.49L105.35,2.6h25.31l3.53,18.42a8,8,0,0,0,4,7.49c5.34,3.22,10.32,7.14,14.79,11.66a8,8,0,0,0,8.52,2.06l24.5-9.93,13,22.35-31.57,23.53a8,8,0,0,0-.79,8.51c2.48,5.43,4.49,11.3,6,17.26a8,8,0,0,0,6.6,6l49.08,8.05Z" /></svg>
);
const BarChart3 = ({ className }: { className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M224,200h-8V40a8,8,0,0,0-8-8H152a8,8,0,0,0-8,8V200H112V104a8,8,0,0,0-8-8H48a8,8,0,0,0-8,8V200H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16ZM160,48h40V200H160ZM56,112H96V200H56Z" /></svg>
);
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
