/**
 * White-Label Branding Configuration
 * 
 * This file contains all branding-related configuration that can be easily
 * customized for different clients or deployments.
 * 
 * For production white-label deployments, these values should be set via
 * environment variables or a configuration management system.
 */

import { DOMAIN_NAME, WEBSITE_URL } from './domains';

const domain = DOMAIN_NAME;

export const branding = {
  // Company Information — NEUTRAL defaults. Real identity ALWAYS comes from
  // the shop profile (useShop().brand / getShopProfile()); these env
  // fallbacks exist only for platform-level surfaces outside any shop.
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME || 'Artemify',
  companyNameFa: process.env.NEXT_PUBLIC_COMPANY_NAME_FA || process.env.NEXT_PUBLIC_COMPANY_NAME || 'فروشگاه اینترنتی',
  companyTagline: process.env.NEXT_PUBLIC_COMPANY_TAGLINE || 'Quality products, delivered to your door',
  companyDescription: process.env.NEXT_PUBLIC_COMPANY_DESCRIPTION || 'An online store for quality products',
  
  // Contact Information
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || `support@${domain}`,
  salesEmail: process.env.NEXT_PUBLIC_SALES_EMAIL || `sales@${domain}`,
  supportPhone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || '',
  
  // Social Media
  social: {
    twitter: process.env.NEXT_PUBLIC_TWITTER_URL || `https://twitter.com/${domain.replace(/\./g, '')}`,
    linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL || '',
    github: process.env.NEXT_PUBLIC_GITHUB_URL || '',
    instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL || '',
  },
  
  // Legal
  copyright: `© ${new Date().getFullYear()} ${process.env.NEXT_PUBLIC_COMPANY_NAME || 'Artemify'}. All rights reserved.`,
  
  // URLs
  urls: {
    website: WEBSITE_URL || process.env.NEXT_PUBLIC_WEBSITE_URL || '',
    docs: process.env.NEXT_PUBLIC_DOCS_URL || '',
    blog: process.env.NEXT_PUBLIC_BLOG_URL || '',
    status: process.env.NEXT_PUBLIC_STATUS_URL || '',
    // PixelStack platform site — used only for the footer credit line.
    pixelstack: process.env.NEXT_PUBLIC_PIXELSTACK_URL || 'https://pixelstack.cloud',
  },
  
  // Theme Colors (can be overridden via CSS variables)
  colors: {
    primary: process.env.NEXT_PUBLIC_PRIMARY_COLOR || '#3B82F6', // blue-600
    secondary: process.env.NEXT_PUBLIC_SECONDARY_COLOR || '#8B5CF6', // purple-600
    accent: process.env.NEXT_PUBLIC_ACCENT_COLOR || '#EC4899', // pink-600
  },
  
  // Features (can be toggled per deployment)
  features: {
    googleAuth: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH !== 'false',
    phoneAuth: process.env.NEXT_PUBLIC_ENABLE_PHONE_AUTH !== 'false',
    emailAuth: process.env.NEXT_PUBLIC_ENABLE_EMAIL_AUTH !== 'false',
    passwordAuth: process.env.NEXT_PUBLIC_ENABLE_PASSWORD_AUTH !== 'false',
    rememberMe: process.env.NEXT_PUBLIC_ENABLE_REMEMBER_ME !== 'false',
  },

  // Auth page hero highlights (white-label via env). Empty strings fall back to defaults.
  authHighlights: {
    secure: {
      title: process.env.NEXT_PUBLIC_AUTH_HIGHLIGHT_1_TITLE || '',
      description: process.env.NEXT_PUBLIC_AUTH_HIGHLIGHT_1_DESC || '',
    },
    performance: {
      title: process.env.NEXT_PUBLIC_AUTH_HIGHLIGHT_2_TITLE || '',
      description: process.env.NEXT_PUBLIC_AUTH_HIGHLIGHT_2_DESC || '',
    },
    support: {
      title: process.env.NEXT_PUBLIC_AUTH_HIGHLIGHT_3_TITLE || '',
      description: process.env.NEXT_PUBLIC_AUTH_HIGHLIGHT_3_DESC || '',
    },
  },
  
  // SEO
  seo: {
    title: process.env.NEXT_PUBLIC_SEO_TITLE || 'PixelStack - Enterprise E-Commerce Platform',
    description: process.env.NEXT_PUBLIC_SEO_DESCRIPTION || 'Modern, scalable e-commerce platform built for enterprise businesses',
    keywords: process.env.NEXT_PUBLIC_SEO_KEYWORDS || 'ecommerce, enterprise, platform, online store',
  },
};

// Helper function to check if running in white-label mode
export const isWhiteLabel = () => {
  return process.env.NEXT_PUBLIC_WHITE_LABEL_MODE === 'true';
};

// Helper function to get logo URL
export const getLogoUrl = (variant: 'light' | 'dark' = 'light') => {
  if (variant === 'dark') {
    return process.env.NEXT_PUBLIC_LOGO_DARK_URL || '/images/logo.png';
  }
  return process.env.NEXT_PUBLIC_LOGO_LIGHT_URL || '/images/logo.png';
};

// Helper function to get favicon URL
export const getFaviconUrl = () => {
  return process.env.NEXT_PUBLIC_FAVICON_URL || '/favicon.ico';
};
