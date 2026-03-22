// src/components/blog/BlogPostCard.tsx

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getStrapiMediaUrl } from '../../lib/strapi';

/**
 * ============================================================================
 * Type Definitions
 * Defines the expected structure of blog post data coming from the API.
 * ============================================================================
 */

interface Author {
  name?: string;
}

interface ImageFormat {
  url: string;
}

interface CoverImage {
  url: string;
  formats?: {
    thumbnail?: ImageFormat;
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
}

/**
 * ============================================================================
 * BlogPostCard Component
 * Displays a preview card for a blog post including image, title, excerpt,
 * author information, and publication date.
 * ============================================================================
 */

const BlogPostCard: React.FC<BlogPostCardProps> = ({ post }) => {
  if (!post) {
    return null;
  }

  const { slug, title, excerpt, author, publishedDate, coverImage } = post;

  /**
   * Determine the thumbnail image URL.
   * Prefer the Strapi thumbnail format if available,
   * otherwise fall back to the original image.
   */
  const thumbnailPath = coverImage?.formats?.thumbnail?.url ?? coverImage?.url;

  const thumbnailUrl = thumbnailPath
    ? getStrapiMediaUrl(thumbnailPath) || '/images/placeholder.jpg'
    : '/images/placeholder.jpg';

  return (
    <Link
      href={`/blog/${slug}`}
      className="flex flex-col overflow-hidden rounded-lg shadow-lg transition-shadow duration-300 hover:shadow-xl"
    >
      <div className="relative h-48 flex-shrink-0">
        <Image
          className="object-cover"
          src={thumbnailUrl}
          alt={title || 'Blog post image'}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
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