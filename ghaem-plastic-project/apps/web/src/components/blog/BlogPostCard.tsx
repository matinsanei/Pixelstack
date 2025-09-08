// src/components/blog/BlogPostCard.tsx

import React from 'react';
import Link from 'next/link'; // استفاده از Link مخصوص Next.js
import Image from 'next/image';

// ✅ برای آدرس عکس‌ها همچنان به این متغیر نیاز داریم
// در Next.js از NEXT_PUBLIC_... استفاده می‌کنیم
const STRAPI_BASE_URL = process.env.NEXT_PUBLIC_STRAPI_BASE_URL || '';

// ============================================================================
// تعریف تایپ‌ها (Interfaces) برای داده‌های ورودی
// ============================================================================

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

// ============================================================================
// کامپوننت اصلی BlogPostCard
// ============================================================================

const BlogPostCard: React.FC<BlogPostCardProps> = ({ post }) => {
  if (!post) {
    return null;
  }

  const { slug, title, excerpt, author, publishedDate, coverImage } = post;

  const thumbnailUrl = coverImage?.formats?.thumbnail?.url
    ? `${STRAPI_BASE_URL}${coverImage.formats.thumbnail.url}`
    : (coverImage?.url ? `${STRAPI_BASE_URL}${coverImage.url}` : '/images/placeholder.jpg');

  return (
    <Link 
      href={`/blog/${slug}`} 
      className="flex flex-col overflow-hidden rounded-lg shadow-lg transition-shadow duration-300 hover:shadow-xl"
    >
      <div className="flex-shrink-0 relative h-48">
        <Image 
          className="object-cover" 
          src={thumbnailUrl} 
          alt={title || 'تصویر پست'}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        />
      </div>
      <div className="flex flex-1 flex-col justify-between bg-white p-6">
        <div className="flex-1">
          <h3 className="mt-2 text-xl font-semibold text-gray-900 line-clamp-2">{title}</h3>
          <p className="mt-3 text-base text-gray-500 line-clamp-3">{excerpt}</p>
        </div>
        <div className="mt-6 flex items-center">
          <div className="text-sm text-gray-500">
            <span>{author?.name || 'نویسنده ناشناس'}</span>
            <span className="mx-1.5">&middot;</span>
            <time dateTime={publishedDate}>
              {new Date(publishedDate).toLocaleDateString('fa-IR')}
            </time>
          </div>
        </div>
      </div>
    </Link>
  );
};

export default BlogPostCard;