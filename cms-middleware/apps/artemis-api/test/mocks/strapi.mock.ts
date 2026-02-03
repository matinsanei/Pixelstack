/**
 * @fileoverview Strapi v5 Mock Data
 * @module test/mocks/strapi
 * 
 * Deep mocks for Strapi v5 JSON responses
 * Covers Dynamic Zones, Components, Media, Relations
 */

export interface StrapiMockComponent {
  __component: string;
  id: number;
  [key: string]: any;
}

export interface StrapiMockMedia {
  data: {
    id: number;
    attributes: {
      name: string;
      alternativeText: string;
      caption: string;
      width: number;
      height: number;
      formats: Record<string, any>;
      hash: string;
      ext: string;
      mime: string;
      size: number;
      url: string;
      previewUrl: string | null;
      provider: string;
      provider_metadata: any | null;
      createdAt: string;
      updatedAt: string;
    };
  } | null;
}

/**
 * Mock Strapi Hero Block
 */
export const mockStrapiHero: StrapiMockComponent = {
  __component: 'blocks.hero',
  id: 1,
  title: 'Welcome to {{company.name}}',
  subtitle: 'The {{product.tagline}} you need',
  ctaText: 'Get Started',
  ctaLink: '/signup',
  backgroundImage: {
    data: {
      id: 1,
      attributes: {
        name: 'hero-bg.jpg',
        alternativeText: 'Hero Background',
        caption: '',
        width: 1920,
        height: 1080,
        formats: {},
        hash: 'hero_bg_abc123',
        ext: '.jpg',
        mime: 'image/jpeg',
        size: 245.6,
        url: '/uploads/hero_bg_abc123.jpg',
        previewUrl: null,
        provider: 'local',
        provider_metadata: null,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  },
};

/**
 * Mock Strapi Button Component
 */
export const mockStrapiButton: StrapiMockComponent = {
  __component: 'blocks.button',
  id: 2,
  label: '{{cta.text}}',
  variant: 'primary',
  size: 'large',
  href: '{{cta.link}}',
  icon: 'arrow-right',
};

/**
 * Mock Strapi Card Component
 */
export const mockStrapiCard: StrapiMockComponent = {
  __component: 'blocks.card',
  id: 3,
  title: 'Feature {{index}}',
  description: 'This is a {{feature.type}} feature',
  image: {
    data: {
      id: 2,
      attributes: {
        name: 'feature-icon.png',
        alternativeText: 'Feature Icon',
        caption: '',
        width: 400,
        height: 400,
        formats: {
          thumbnail: {
            ext: '.png',
            url: '/uploads/thumbnail_feature_icon.png',
            hash: 'thumbnail_feature_icon',
            mime: 'image/png',
            name: 'thumbnail_feature-icon.png',
            path: null,
            size: 12.4,
            width: 156,
            height: 156,
          },
        },
        hash: 'feature_icon_xyz789',
        ext: '.png',
        mime: 'image/png',
        size: 45.2,
        url: '/uploads/feature_icon_xyz789.png',
        previewUrl: null,
        provider: 'local',
        provider_metadata: null,
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      },
    },
  },
  tags: ['{{tag.1}}', '{{tag.2}}'],
};

/**
 * Mock Strapi Dynamic Zone with nested components
 */
export const mockStrapiDynamicZone: StrapiMockComponent[] = [
  mockStrapiHero,
  {
    __component: 'blocks.grid',
    id: 4,
    columns: 3,
    gap: 'medium',
    children: [mockStrapiCard, mockStrapiCard, mockStrapiCard],
  },
  mockStrapiButton,
];

/**
 * Mock Strapi Page Response (Full API Response)
 */
export const mockStrapiPageResponse = {
  data: {
    id: 1,
    attributes: {
      title: 'Landing Page',
      slug: 'home',
      description: 'Main landing page',
      content: mockStrapiDynamicZone,
      seo: {
        metaTitle: 'Welcome',
        metaDescription: 'Landing page description',
        keywords: 'artemis, cms, headless',
        metaImage: null,
        canonicalURL: 'https://example.com',
      },
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
      publishedAt: '2024-01-01T00:00:00.000Z',
    },
  },
  meta: {},
};

/**
 * Mock Strapi Collection Response (List)
 */
export const mockStrapiCollectionResponse = {
  data: [
    {
      id: 1,
      attributes: {
        title: 'Blog Post 1',
        content: 'Content here',
        author: {
          data: {
            id: 1,
            attributes: {
              name: 'John Doe',
              email: 'john@example.com',
            },
          },
        },
      },
    },
    {
      id: 2,
      attributes: {
        title: 'Blog Post 2',
        content: 'More content',
        author: {
          data: {
            id: 2,
            attributes: {
              name: 'Jane Smith',
              email: 'jane@example.com',
            },
          },
        },
      },
    },
  ],
  meta: {
    pagination: {
      page: 1,
      pageSize: 25,
      pageCount: 1,
      total: 2,
    },
  },
};

/**
 * Mock Strapi Component with Missing Fields (Edge Case)
 */
export const mockStrapiInvalidComponent: StrapiMockComponent = {
  __component: 'blocks.hero',
  id: 999,
  // Missing required fields: title, subtitle, ctaText
};

/**
 * Mock Strapi Component with Malformed Bindings (Edge Case)
 */
export const mockStrapiMalformedBindings: StrapiMockComponent = {
  __component: 'blocks.button',
  id: 888,
  label: '{{unclosed.variable',
  href: 'invalid{{}}binding',
  variant: '{{nested.{{double}}.bind}}',
};

/**
 * Mock Strapi Component with XSS Attempts (Security Test)
 */
export const mockStrapiXSSAttempt: StrapiMockComponent = {
  __component: 'blocks.card',
  id: 777,
  title: '<script>alert("XSS")</script>',
  description: 'javascript:alert(1)',
  className: 'onclick=alert(1)',
};
