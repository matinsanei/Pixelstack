'use client';

import { Shield, Lock, Eye, Bug, Key, HardDrive as Server } from '@phosphor-icons/react';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { DOMAIN_NAME } from '@/config/domains';

const securityEmail = process.env.NEXT_PUBLIC_SECURITY_EMAIL || `security@${DOMAIN_NAME}`;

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
          <span className="text-purple-600 dark:text-purple-400">{securityEmail}</span>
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
