// src/services/blog.api.service.ts

import api from "./api";

/**
 * Blog author representation returned by the API.
 */
export interface Author {
  name: string;
}

/**
 * Blog post entity returned by the backend blog API.
 * All properties are required to ensure strict typing
 * and predictable rendering in the frontend.
 */
export interface BlogPost {
  id: string | number;
  title: string;
  slug: string;
  content: string;
  author: Author;
  createdAt: string;
  excerpt: string;
  publishedDate: string;
  imageUrl: string;
}

/**
 * Fetch all published blog posts from the backend API.
 *
 * Notes:
 * - During Next.js build phase the API service may not be available.
 * - In such cases an empty array is returned to avoid build failures.
 */
export const getBlogPosts = async (): Promise<BlogPost[]> => {
  if (
    !process.env.API_BASE_URL ||
    process.env.NEXT_PHASE === "phase-production-build"
  ) {
    return [];
  }

  try {
    const response = await api.get("/api/blog");
    return response.data;
  } catch (error) {
    console.error("Blog API request failed (getBlogPosts):", error);
    return [];
  }
};

/**
 * Fetch a single blog post by its slug identifier.
 *
 * Returns null if the post cannot be retrieved or does not exist.
 */
export const getPostBySlug = async (
  slug: string
): Promise<BlogPost | null> => {
  try {
    const response = await api.get(`/api/blog/${slug}`);
    return response.data;
  } catch (error) {
    console.error(`Blog API request failed (getPostBySlug: ${slug}):`, error);
    return null;
  }
};