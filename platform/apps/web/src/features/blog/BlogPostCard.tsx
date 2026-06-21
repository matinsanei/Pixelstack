'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useProgressiveImage } from '@/shared/ui/ProgressiveImg';
import type { StrapiMedia } from '@/lib/progressive-image';

/**
 * ============================================================================
 * Type Definitions
 * Defines the expected structure of blog post data coming from the API.
 * ============================================================================
 */

interface Author {
  name?: string;
}

interface CoverImage {
  url: string;
  formats?: {
    thumbnail?: {
      url: string;
    };
  };
}

interface PostData {
  slug: string;
  title: string;
  excerpt: string;
  author?: Author;
  publishedDate: string;
  coverImage?: CoverImage;
}

interface BlogPostCardProps {
  post: PostData;
  priority?: boolean;
}

/**
 * ============================================================================
 * BlogPostCard Component
 * Displays a preview card for a blog post including image, title, excerpt,
 * author information, and publication date.
 * 
 * 📌 Note: Image URLs are now fully resolved by the backend.
 * No client-side Strapi URL helper is needed.
 * ============================================================================
 */

const BlogPostCard: React.FC<BlogPostCardProps> = ({ post, priority = false }) => {
  if (!post) {
    return null;
  }

  const { slug, title, excerpt, author, publishedDate, coverImage } = post;

  /**
   * Determine the thumbnail image URL.
   * Prefer the Strapi thumbnail format if available,
   * otherwise fall back to the original image.
   * URLs are already complete from the backend.
   */
  const media: StrapiMedia | null = coverImage?.url
    ? { url: coverImage.url, formats: coverImage.formats ? { thumbnail: coverImage.formats.thumbnail } : undefined }
    : null;
  const { src, isFullQuality, setRef, imgStyle } = useProgressiveImage(media, {
    priority,
    rootMargin: '300px',
  });

  return (
    <Link
      href={`/blog/${slug}`}
      className="flex flex-col overflow-hidden rounded-lg shadow-lg transition-shadow duration-300 hover:shadow-xl"
    >
      <div
        ref={setRef as React.RefCallback<HTMLDivElement>}
        className="relative h-48 flex-shrink-0"
      >
        <Image
          className={`object-cover transition-all duration-700`}
          src={src}
          alt={title || 'Blog post image'}
          fill
          priority={priority}
          fetchPriority="low"
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          style={imgStyle}
        />
      </div>

      <div className="flex flex-1 flex-col justify-between bg-white p-6">
        <div className="flex-1">
          <h3 className="mt-2 line-clamp-2 text-xl font-semibold text-gray-900">
            {title}
          </h3>

          <p className="mt-3 line-clamp-3 text-base text-gray-500">
            {excerpt}
          </p>
        </div>

        <div className="mt-6 flex items-center">
          <div className="text-sm text-gray-500">
            <span>{author?.name || 'Unknown Author'}</span>
            <span className="mx-1.5">&middot;</span>

            <time dateTime={publishedDate}>
              {new Date(publishedDate).toLocaleDateString('en-US')}
            </time>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default BlogPostCard;