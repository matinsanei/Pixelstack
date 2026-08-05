import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { DOMAIN_NAME } from '@/config/domains';

const privacyEmail = process.env.NEXT_PUBLIC_PRIVACY_EMAIL || `privacy@${DOMAIN_NAME}`;

export default function PrivacyPage() {
  const sections = [
    {
      title: '1. Information We Collect',
      content: `We collect information necessary to provide and improve the PixelStack platform:

Account Information: Name, email address, and authentication credentials when you create an account.

Transaction Data: Order history, payment references (processed securely via third-party processors), and shipping addresses.

Usage Analytics: Page views, feature interactions, and performance metrics collected through our own infrastructure — not third-party trackers.

Technical Data: IP address, browser type, device information, and session identifiers for security and debugging purposes.`
    },
    {
      title: '2. How We Use Your Information',
      content: `Your data is used exclusively for:

Operating and maintaining the PixelStack platform and your storefront.
Processing transactions and fulfilling orders placed through your store.
Providing customer support and responding to technical inquiries.
Improving platform performance through aggregated, anonymized analytics.
Enforcing security policies and detecting fraudulent activity.
Complying with legal obligations when required by law.`
    },
    {
      title: '3. Data Ownership',
      content: `You retain full ownership of all data stored within your PixelStack instance. We do not access, sell, or share your business data with third parties.

Your product catalog, customer records, order data, and content remain your intellectual property. We act solely as a data processor on your behalf.

Upon license termination, you may export all data in standard formats (JSON, CSV) within 30 days.`
    },
    {
      title: '4. Data Security',
      content: `We implement enterprise-grade security measures:

TLS 1.3 encryption for all data in transit.
AES-256 encryption for data at rest.
Regular security audits and penetration testing.
SOC 2 Type II certified infrastructure.
Automated vulnerability scanning with < 24 hour remediation SLA.`
    },
    {
      title: '5. Third-Party Services',
      content: `PixelStack integrates with select third-party services for payment processing and content delivery. These services are bound by contractual data protection obligations and are not permitted to use your data for their own purposes.

We do not use advertising networks, social media trackers, or behavioral analytics services.`
    },
    {
      title: '6. Your Rights',
      content: `Under applicable data protection laws (GDPR, CCPA), you have the right to:

Access, correct, or delete your personal data.
Export your data in machine-readable format.
Object to processing of your personal data.
Withdraw consent at any time where consent is the legal basis.
Lodge a complaint with the relevant supervisory authority.`
    },
    {
      title: '7. Contact',
      content: `For privacy-related inquiries:

Email: {privacyEmail}
Response SLA: 48 hours

For data subject access requests, please include proof of identity and specify the data you wish to access.`
    },
  ];

  return (
    <EnterprisePageLayout
      tag="// PRIVACY"
      title="Privacy"
      highlight="Policy"
      subtitle="Your data is yours. We built PixelStack with privacy as a core architectural principle, not an afterthought."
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
