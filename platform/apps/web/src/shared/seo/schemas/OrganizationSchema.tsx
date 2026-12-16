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
  name = "Online store",
  url = "",
  logo = "/images/logo.png",
  telephone,
  socialLinks = [],
}: OrganizationSchemaProps) {
  const normalizedTelephone = (telephone || "").trim();
  const normalizedSocial = (socialLinks || []).filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url,
    logo,
    ...(normalizedTelephone
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            telephone: normalizedTelephone,
            contactType: "customer service",
            areaServed: "IR",
            availableLanguage: ["Persian", "English"],
          },
        }
      : {}),
    ...(normalizedSocial.length > 0 && {
      sameAs: normalizedSocial,
    }),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
    />
  );
}