/**
 * Product Schema Component
 * 
 * Generates structured data (JSON-LD) for product pages to enable rich snippets
 * in Google search results (ratings, price, availability, etc.)
 * 
 * @see https://schema.org/Product
 */

interface ProductSchemaProps {
  product: {
    name: string;
    description: string | null;
    image: string | null;
    price: number;
    currency: string;
    availability: 'InStock' | 'OutOfStock' | 'PreOrder';
    brand?: string;
    rating?: number;
    reviewCount?: number;
    sku?: string;
  };
}

export function ProductSchema({ product }: ProductSchemaProps) {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.name,
    image: product.image || '',
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: product.currency || 'IRR',
      availability: `https://schema.org/${product.availability}`,
      url: typeof window !== 'undefined' ? window.location.href : '',
    },
    ...(product.brand && {
      brand: {
        '@type': 'Brand',
        name: product.brand,
      },
    }),
    ...(product.rating && {
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: product.rating,
        reviewCount: product.reviewCount || 0,
        bestRating: 5,
        worstRating: 1,
      },
    }),
    ...(product.sku && {
      sku: product.sku,
    }),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
