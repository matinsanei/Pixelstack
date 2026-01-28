/**
 * Organization Schema Component
 * 
 * Generates structured data for the organization/business
 * Used on homepage and other key pages
 * 
 * @see https://schema.org/Organization
 */

interface OrganizationSchemaProps {
  name?: string;
  url?: string;
  logo?: string;
  telephone?: string;
  socialLinks?: string[];
}

export function OrganizationSchema({
  name = 'فروشگاه پلاستیک قائم',
  url = 'https://ignitestack.cloud',
  logo = '/logo.png',
  telephone = '+98-21-12345678',
  socialLinks = [],
}: OrganizationSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
    logo,
    contactPoint: {
      '@type': 'ContactPoint',
      telephone,
      contactType: 'customer service',
      areaServed: 'IR',
      availableLanguage: ['fa', 'en'],
    },
    ...(socialLinks.length > 0 && {
      sameAs: socialLinks,
    }),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
