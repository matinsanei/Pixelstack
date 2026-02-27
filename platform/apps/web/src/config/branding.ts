/**
 * White-Label Branding Configuration
 * 
 * This file contains all branding-related configuration that can be easily
 * customized for different clients or deployments.
 * 
 * For production white-label deployments, these values should be set via
 * environment variables or a configuration management system.
 */

export const branding = {
  // Company Information
  companyName: process.env.NEXT_PUBLIC_COMPANY_NAME || 'PixelStack',
  companyTagline: process.env.NEXT_PUBLIC_COMPANY_TAGLINE || 'Enterprise E-Commerce Platform',
  companyDescription: process.env.NEXT_PUBLIC_COMPANY_DESCRIPTION || 'Your enterprise e-commerce platform for modern businesses',
  
  // Contact Information
  supportEmail: process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@pixelstack.cloud',
  salesEmail: process.env.NEXT_PUBLIC_SALES_EMAIL || 'sales@pixelstack.cloud',
  supportPhone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || '+1 (555) 123-4567',
  
  // Social Media
  social: {
    twitter: process.env.NEXT_PUBLIC_TWITTER_URL || 'https://twitter.com/pixelstack',
    linkedin: process.env.NEXT_PUBLIC_LINKEDIN_URL || 'https://linkedin.com/company/pixelstack',
    github: process.env.NEXT_PUBLIC_GITHUB_URL || 'https://github.com/pixelstack',
    instagram: process.env.NEXT_PUBLIC_INSTAGRAM_URL || 'https://instagram.com/pixelstack',
  },
  
  // Legal
  copyright: `© ${new Date().getFullYear()} ${process.env.NEXT_PUBLIC_COMPANY_NAME || 'PixelStack'}. All rights reserved.`,
  
  // URLs
  urls: {
    website: process.env.NEXT_PUBLIC_WEBSITE_URL || 'https://pixelstack.cloud',
    docs: process.env.NEXT_PUBLIC_DOCS_URL || 'https://docs.pixelstack.cloud',
    blog: process.env.NEXT_PUBLIC_BLOG_URL || 'https://blog.pixelstack.cloud',
    status: process.env.NEXT_PUBLIC_STATUS_URL || 'https://status.pixelstack.cloud',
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
    return process.env.NEXT_PUBLIC_LOGO_DARK_URL || '/logo-dark.svg';
  }
  return process.env.NEXT_PUBLIC_LOGO_LIGHT_URL || '/logo.svg';
};

// Helper function to get favicon URL
export const getFaviconUrl = () => {
  return process.env.NEXT_PUBLIC_FAVICON_URL || '/favicon.ico';
};
