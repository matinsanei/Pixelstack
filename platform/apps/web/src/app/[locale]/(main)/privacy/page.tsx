import { getTranslations, setRequestLocale } from 'next-intl/server';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { DOMAIN_NAME } from '@/config/domains';
import { fetchInfoPage, infoSections } from '@/lib/info';

const privacyEmail = process.env.NEXT_PUBLIC_PRIVACY_EMAIL || `privacy@${DOMAIN_NAME}`;

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('privacy');
  // CMS-first: tenant's published `privacy` doc wins; neutral static copy stays as fallback.
  const doc = await fetchInfoPage('privacy');
  const sections = infoSections(doc) || (t.raw('sections') as Array<{ title: string; content: string }>);

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
    >
      <div className="text-xs text-gray-500 dark:text-gray-600 font-bold mb-8">
        {t('lastUpdated')}
      </div>

      <div className="space-y-12">
        {sections.map((s) => (
          <div key={s.title} className="space-y-4">
            <h2 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">{s.title}</h2>
            <div className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line border-l-2 border-zinc-200 dark:border-white/15 pl-6">
              {s.content.replace('%email%', privacyEmail)}
            </div>
          </div>
        ))}
      </div>
    </EnterprisePageLayout>
  );
}