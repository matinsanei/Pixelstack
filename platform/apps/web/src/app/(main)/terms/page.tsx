'use client';

import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default function TermsPage() {
  const sections = [
    {
      title: '1. Acceptance of Terms',
      content: `By accessing or using the PixelStack platform ("Service"), you agree to be bound by these Terms of Service. If you do not agree, do not use the Service.

These terms apply to all users, including store owners, administrators, and end customers interacting through stores powered by PixelStack.`
    },
    {
      title: '2. Account Responsibilities',
      content: `You are responsible for:

Maintaining the confidentiality of your account credentials.
All activities that occur under your account.
Ensuring that your account information is accurate and up to date.
Immediately notifying us of any unauthorized use of your account.

We reserve the right to suspend or terminate accounts that violate these terms.`
    },
    {
      title: '3. Acceptable Use',
      content: `You may not use PixelStack to:

Sell prohibited goods or services as defined by applicable law.
Distribute malware, phishing content, or malicious scripts.
Conduct denial-of-service attacks or abuse platform resources.
Scrape, mine, or exfiltrate data from other stores or the platform.
Circumvent rate limits, security controls, or access restrictions.
Resell, sublicense, or redistribute PixelStack without authorization.`
    },
    {
      title: '4. Intellectual Property',
      content: `All content, trademarks, and intellectual property within the PixelStack platform remain the property of their respective owners.

You retain ownership of all content you create and upload through the Service. By uploading content, you grant PixelStack a limited license to process and display that content as necessary to provide the Service.

The PixelStack software, its architecture, and source code are protected by the PixelStack Commercial Platform License.`
    },
    {
      title: '5. Payments and Billing',
      content: `Payment processing is handled by third-party providers. PixelStack does not store credit card numbers or banking credentials.

Subscription fees are billed in advance on the billing cycle specified in your license agreement. All fees are non-refundable unless otherwise stated.

We reserve the right to modify pricing with 30 days written notice.`
    },
    {
      title: '6. Service Availability',
      content: `We target 99.99% uptime for all production services. Scheduled maintenance windows are communicated at least 72 hours in advance.

We are not liable for downtime caused by factors outside our reasonable control, including but not limited to: natural disasters, internet outages, or third-party service failures.`
    },
    {
      title: '7. Limitation of Liability',
      content: `To the maximum extent permitted by law:

PixelStack shall not be liable for indirect, incidental, special, consequential, or punitive damages.
Our total liability shall not exceed the fees paid by you in the 12 months preceding the claim.
We provide the Service "as is" without warranties beyond those stated in your license agreement.`
    },
    {
      title: '8. Termination',
      content: `Either party may terminate this agreement with 30 days written notice.

We may immediately terminate access for material breach of these terms. Upon termination:

Your right to use the Service ceases immediately.
You may export your data within 30 days of termination.
Provisions that by their nature should survive termination will remain in effect.`
    },
    {
      title: '9. Changes to Terms',
      content: `We may update these terms from time to time. Material changes will be communicated via email and/or platform notification at least 30 days before taking effect.

Continued use of the Service after changes take effect constitutes acceptance of the updated terms.`
    },
    {
      title: '10. Governing Law',
      content: `These terms are governed by the laws of the jurisdiction in which PixelStack operates. Any disputes shall be resolved through binding arbitration before litigation.

For disputes arising from these terms, the parties agree to attempt resolution through good-faith negotiation before pursuing formal remedies.`
    },
  ];

  return (
    <EnterprisePageLayout
      tag="// TERMS"
      title="Terms of"
      highlight="Service"
      subtitle="Clear, fair terms governing the use of the PixelStack platform. No hidden clauses, no predatory language."
    >
      <div className="text-xs text-gray-500 dark:text-gray-600 font-bold mb-8">
        Last updated: June 21, 2026 — Effective: July 1, 2026
      </div>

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
    </EnterprisePageLayout>
  );
}
