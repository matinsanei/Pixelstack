// src/features/blog/services/blog.api.service.ts
import { logger } from "@/lib/logger";
import { PUBLIC_API_URL, INTERNAL_API_URL } from "@/config/domains";

export interface CoverImage {
  url: string;
  formats?: {
    thumbnail?: { url: string; width: number; height: number };
    small?: { url: string; width: number; height: number };
    medium?: { url: string; width: number; height: number };
    large?: { url: string; width: number; height: number };
  };
}

export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  coverImage: CoverImage | null;
  author?: { name: string };
  createdAt: string;
  publishedDate: string;
}

const API_BASE_URL = typeof window === 'undefined'
  ? process.env.API_BASE_URL || INTERNAL_API_URL || PUBLIC_API_URL
  : process.env.NEXT_PUBLIC_API_URL || PUBLIC_API_URL;

const mapPost = (raw: any): BlogPost | null => {
  if (!raw) return null;
  return {
    slug: raw.slug,
    title: raw.title,
    excerpt: raw.excerpt || '',
    content: raw.content || '',
    coverImage: raw.coverImage || null,
    author: raw.author ? { name: raw.author.name } : undefined,
    createdAt: raw.publishedDate || raw.createdAt,
    publishedDate: raw.publishedDate || raw.createdAt,
  };
};

export async function getBlogPosts(locale: string = 'fa'): Promise<BlogPost[]> {
  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    const { getMockBlogPosts } = await import('@/mocks/blog-mock');
    return getMockBlogPosts(locale);
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/blog`, { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return (Array.isArray(data) ? data : []).map(mapPost).filter(Boolean) as BlogPost[];
  } catch (error) {
    logger.error('Error fetching blog posts:', error);
    return [];
  }
}

export async function getPostBySlug(slug: string, locale: string = 'fa'): Promise<BlogPost | null> {
  if (process.env.NEXT_PUBLIC_MOCKED === '1') {
    const { findMockBlogPost } = await import('@/mocks/blog-mock');
    return findMockBlogPost(slug, locale);
  }
  try {
    const res = await fetch(`${API_BASE_URL}/api/blog/${slug}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const raw = await res.json();
    return mapPost(raw);
  } catch (error) {
    logger.error(`Error fetching post by slug ${slug}:`, error);
    return null;
  }
}