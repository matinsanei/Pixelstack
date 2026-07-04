/**
 * Organization Structured Data Component
 *
 * Generates Schema.org structured data for the business organization.
 * Intended for use on the homepage and other primary pages to improve SEO
 * and search engine understanding of the brand.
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
  name = "Pixel Stack Platform",
  url = "https://pixelstack.cloud",
  logo = "/logo.png",
  telephone = "+98-21-12345678",
  socialLinks = [],
}: OrganizationSchemaProps) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url,
    logo,
    contactPoint: {
      "@type": "ContactPoint",
      telephone,
      contactType: "customer service",
      areaServed: "IR",
      availableLanguage: ["Persian", "English"],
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