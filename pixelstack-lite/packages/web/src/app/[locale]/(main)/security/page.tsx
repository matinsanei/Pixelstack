'use client';

import { ShieldIcon as Shield, EyeIcon as Eye, FileTextIcon } from '@/shared/ui/Icons';
// Inline SVG for security page
const Lock = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208ZM128,140a12,12,0,1,1-12,12A12,12,0,0,1,128,140Z" /></svg>);
const Bug = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M224,104h-29.81a80.07,80.07,0,0,0-10.19-24H224a8,8,0,0,0,0-16H168.77A79.56,79.56,0,0,0,128,48a79.56,79.56,0,0,0-40.77,16H32a8,8,0,0,0,0,16H71.93A80.08,80.08,0,0,0,61.81,104H32a8,8,0,0,0,0,16H60.4a80,80,0,0,0,4.41,20H32a8,8,0,0,0,0,16H73.17A80,80,0,0,0,224,144V136h-4A80,80,0,0,0,224,120V104Z" /></svg>);
const Key = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M216.53,103.53l-96,96a8,8,0,0,1-11.06-11.06L116,182H104a8,8,0,0,1-8-8V160H80a8,8,0,0,1-8-8V138.06l-2.53,2.47A8,8,0,0,1,58.41,129.22l24-96A8,8,0,0,1,96,27.8l120,48a8,8,0,0,1,0.53,27.73Zm-23.15-3.65L88,56.33,68.37,133.25l9.36-9.17A8,8,0,0,1,88,122h16v16h16a8,8,0,0,1,8,8V160h16a8,8,0,0,1,5.65,2.34l10.34,10.35Z" /></svg>);
const Server = ({ className }: { className?: string }) => (<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden><path d="M208,80H48A24,24,0,0,0,24,104v16a24,24,0,0,0,24,24H208a24,24,0,0,0,24-24V104A24,24,0,0,0,208,80Zm8,40a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V104a8,8,0,0,1,8-8H208a8,8,0,0,1,8,8Zm0,96H48a24,24,0,0,1-24-24V176a24,24,0,0,1,24-24H208a24,24,0,0,1,24,24v16A24,24,0,0,1,216,216Zm8-40a8,8,0,0,0-8-8H48a8,8,0,0,0-8,8v16a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8Z" /></svg>);
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function SecurityPage() {
  return (
    <EnterprisePageLayout
      tag="// SECURITY"
      title="Platform"
      highlight="Security"
      subtitle="PixelStack is engineered with security-first architecture. Every layer is designed to protect your data, your customers, and your business."
    >
      {/* Security principles */}
      <div className="space-y-6">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Security Principles</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { icon: Shield, title: 'Zero Trust Architecture', desc: 'Every request is authenticated and authorized. No implicit trust between services.' },
            { icon: Lock, title: 'End-to-End Encryption', desc: 'TLS 1.3 for transport. AES-256 for data at rest. No exceptions.' },
            { icon: Eye, title: 'Full Audit Logging', desc: 'Every mutation is logged with actor identity, timestamp, and payload hash.' },
            { icon: Bug, title: 'Vulnerability Disclosure', desc: 'Responsible disclosure program with 90-day remediation commitment.' },
            { icon: Key, title: 'Secret Management', desc: 'Hardware-backed secret storage. No plaintext credentials in code or config.' },
            { icon: Server, title: 'Infrastructure Isolation', desc: 'Multi-tenant data isolation at the database level. No shared schemas.' },
          ].map((item) => (
            <div key={item.title} className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-500 transition-colors">
              <item.icon className="w-6 h-6 text-purple-600 dark:text-purple-600 mb-4" />
              <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-2">{item.title}</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Reporting */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-4">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">Report a Vulnerability</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-2xl">
          If you discover a security vulnerability in PixelStack, please report it responsibly. We commit to acknowledging reports within 24 hours and providing a remediation timeline within 72 hours.
        </p>
        <div className="bg-white dark:bg-[#050505] border border-gray-200 dark:border-white/5 p-4 font-mono text-xs">
          <span className="text-purple-600 dark:text-purple-400">security@pixelstack.cloud</span>
          <span className="text-gray-400 dark:text-gray-600 ml-4">— PGP key available on request</span>
        </div>
      </div>

      {/* Compliance */}
      <div className="space-y-4">
        <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Compliance</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { label: 'SOC 2 Type II', status: 'Certified' },
            { label: 'GDPR', status: 'Compliant' },
            { label: 'ISO 27001', status: 'In Progress' },
            { label: 'PCI DSS', status: 'Compliant' },
          ].map((c) => (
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
