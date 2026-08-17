// src/features/blog/BlogCard.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { BlogPost } from './services/blog.api.service';

const FALLBACK_IMAGE = '/images/fallback-blog.jpg';

interface BlogCardProps {
  post: BlogPost;
  priority?: boolean;
}

const BlogCard: React.FC<BlogCardProps> = ({ post, priority = false }) => {
  const [currentSrc, setCurrentSrc] = useState(FALLBACK_IMAGE);
  const [isLoaded, setIsLoaded] = useState(false);
  const cancelRef = useRef(false);

  const buildSrcSet = () => {
    if (!post.coverImage) {
      return { thumbnail: FALLBACK_IMAGE, medium: FALLBACK_IMAGE, large: FALLBACK_IMAGE };
    }
    const { formats, url } = post.coverImage;
    return {
      thumbnail: formats?.thumbnail?.url || url || FALLBACK_IMAGE,
      medium: formats?.medium?.url || formats?.small?.url || url || FALLBACK_IMAGE,
      large: formats?.large?.url || url || FALLBACK_IMAGE,
    };
  };

  const sources = buildSrcSet();

  useEffect(() => {
    cancelRef.current = false;
    const qualities: ('thumbnail' | 'medium' | 'large')[] = ['thumbnail', 'medium', 'large'];
    let step = 0;

    const loadNext = () => {
      if (cancelRef.current || step >= qualities.length) return;
      const img = new window.Image();
      img.src = sources[qualities[step]];
      img.onload = () => {
        if (!cancelRef.current) {
          setCurrentSrc(sources[qualities[step]]);
          setIsLoaded(true);
          step++;
          if (step < qualities.length) setTimeout(loadNext, 50);
        }
      };
    };

    loadNext();
    return () => { cancelRef.current = true; };
  }, [sources.thumbnail, sources.medium, sources.large]);

  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl bg-white/80 dark:bg-[#141419]/80 border border-white/10 shadow-lg transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
    >
      <div className="relative h-52 w-full overflow-hidden">
        <Image
          src={currentSrc}
          alt={post.title}
          fill
          unoptimized={currentSrc.startsWith("/")}
          priority={priority}
          className={`object-cover transition-all duration-700 ${
            isLoaded ? 'scale-100 blur-0' : 'scale-105 blur-sm'
          }`}
          sizes="(max-width: 768px) 100vw, 33vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold text-gray-900 dark:text-white line-clamp-2 group-hover:text-purple-400 transition-colors">
          {post.title}
        </h3>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400 line-clamp-3">
          {post.excerpt}
        </p>
        <div className="mt-auto pt-4 flex items-center text-xs text-gray-400">
          <span>{post.author?.name || 'Unknown'}</span>
          <span className="mx-2">·</span>
          <time>{new Date(post.publishedDate).toLocaleDateString('en-US')}</time>
        </div>
      </div>
    </Link>
  );
};

export default React.memo(BlogCard);