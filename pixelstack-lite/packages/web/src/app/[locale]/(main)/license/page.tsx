'use client';

import { FileTextIcon as FileText, ExternalLinkIcon as ExternalLink } from '@/shared/ui/Icons';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function LicensePage() {
  const sections = [
    {
      title: '1. License Grant',
      content: `PixelStack grants you a non-exclusive, non-transferable license to use the platform for one specific business or organization identified at the time of purchase.

This license allows you to deploy and operate PixelStack for your own internal business operations and customer services. It does not transfer ownership of the software or its source code.`
    },
    {
      title: '2. Permitted Use',
      content: `You may:

Deploy PixelStack on your own infrastructure or approved hosting providers.
Run multiple instances or clones of the platform for the same licensed business.
Modify the source code for internal use.
Perform security audits and request security reviews.
Request documentation or clarification for specific components when necessary.
Store and manage your own databases and infrastructure.

These rights apply only to the licensed business entity.`
    },
    {
      title: '3. Restrictions',
      content: `You may not:

Resell, sublicense, or redistribute PixelStack.
Use PixelStack to provide services to third-party clients as a platform or SaaS.
Use PixelStack for multiple unrelated businesses under a single license.
Transfer the license to another company or organization without written permission.
Publish or distribute the platform's source code publicly.

Each independent business requires a separate license.`
    },
    {
      title: '4. Business Identity Changes',
      content: `In rare cases, you may request approval to transfer the license to a new brand or business identity controlled by the same owner. Such transfers require written approval from PixelStack and may be subject to review.`
    },
    {
      title: '5. Support and Documentation',
      content: `PixelStack includes internal documentation for many components of the platform. If you are technically qualified and require deeper understanding of a specific system component, we may provide additional documentation or explanations at our discretion.

Security-related reports and responsible vulnerability disclosures will be reviewed and addressed when valid.`
    },
    {
      title: '6. Infrastructure',
      content: `You may operate PixelStack on your own servers, third-party hosting providers, or infrastructure provided by PixelStack (if such services are offered and agreed separately). Infrastructure services are not included in this license unless explicitly contracted.`
    },
    {
      title: '7. No Warranty',
      content: `PixelStack is provided "AS IS", without warranty of any kind, express or implied, including but not limited to warranties of merchantability, fitness for a particular purpose, or non-infringement.`
    },
    {
      title: '8. Limitation of Liability',
      content: `In no event shall PixelStack be liable for any damages, losses, or claims arising from the use or inability to use the software.`
    },
    {
      title: '9. License Termination',
      content: `If you violate the terms of this agreement, PixelStack reserves the right to terminate the license. Upon termination, you must cease using the platform and remove all copies of the software.`
    },
  ];

  return (
    <EnterprisePageLayout
      tag="// LICENSE"
      title="Commercial"
      highlight="License"
      subtitle="PixelStack Commercial Platform License Agreement. Copyright (c) 2026 Matin Sanei. All rights reserved."
    >
      <div className="text-xs text-gray-500 dark:text-gray-600 font-bold mb-8">
        Version 1.0 — Effective: January 1, 2026
      </div>

      {/* Quick summary */}
      <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 space-y-3">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-purple-600" />
          License Summary
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1">
            <span className="text-gray-400 dark:text-gray-600 font-bold uppercase">Type</span>
            <p className="text-gray-800 dark:text-gray-200 font-bold">Per-Business Commercial</p>
          </div>
          <div className="space-y-1">
            <span className="text-gray-400 dark:text-gray-600 font-bold uppercase">Transferable</span>
            <p className="text-gray-800 dark:text-gray-200 font-bold">No (without approval)</p>
          </div>
          <div className="space-y-1">
            <span className="text-gray-400 dark:text-gray-600 font-bold uppercase">Source Code</span>
            <p className="text-gray-800 dark:text-gray-200 font-bold">Internal modification allowed</p>
          </div>
        </div>
      </div>

      {/* Full license text */}
      <div className="space-y-12">
        {sections.map((s) => (
          <div key={s.title} className="space-y-4">
            <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{s.title}</h2>
            <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line border-l-2 border-purple-200 dark:border-purple-900/30 pl-6">
              {s.content}
            </div>
          </div>
        ))}
      </div>

      {/* Contact */}
      <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-8 space-y-3">
        <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">Licensing Contact</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">For licensing inquiries, upgrades, or additional licenses:</p>
        <div className="font-mono text-xs">
          <p className="text-gray-800 dark:text-gray-200">Matin Sanei</p>
          <a href="mailto:saneimatin33@gmail.com" className="text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 mt-1">
            saneimatin33@gmail.com <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </EnterprisePageLayout>
  );
}
