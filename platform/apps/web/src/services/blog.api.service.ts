// src/services/blog.api.service.ts

import api from './api';

export interface Author {
  name: string;
}

export interface BlogPost {
  id: string | number;
  title: string;
  slug: string;
  content: string;
  author: Author;
  createdAt: string;
  // ✅ پراپرتی‌ها اکنون الزامی هستند
  excerpt: string;
  publishedDate: string; // ✅ فرض می‌کنیم که این پراپرتی از API می‌آید
  imageUrl: string; // ✅ فرض می‌کنیم که این پراپرتی از API می‌آید
}

/**
 * دریافت لیست تمام مقالات از بک‌اند.
 */
export const getBlogPosts = async (): Promise<BlogPost[]> => {
  // Skip during build time — API (custom-api) is only available at runtime
  if (!process.env.API_BASE_URL || process.env.NEXT_PHASE === 'phase-production-build') {
    return [];
  }
  try {
    const response = await api.get('/api/blog');
    return response.data;
  } catch (error) {
    console.error("Error fetching blog posts:", error);
    return [];
  }
};

/**
 * دریافت اطلاعات یک مقاله خاص بر اساس slug.
 */
export const getPostBySlug = async (slug: string): Promise<BlogPost | null> => {
  try {
    const response = await api.get(`/api/blog/${slug}`);
    return response.data;
  } catch (error) {
    console.error(`Error fetching post with slug "${slug}":`, error);
    return null;
  }
};