import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getBlogPosts, BlogPost } from '@/features/blog/services/blog.api.service';
import BlogCard from '@/features/blog/BlogCard';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('blog');
  return {
    title: t('title'),
    description: t('latestArticlesDesc'),
    openGraph: {
      title: t('title'),
      description: t('latestArticlesDesc'),
    },
  };
}

const fetchPosts = async (): Promise<BlogPost[]> => {
  try {
    return await getBlogPosts();
  } catch {
    return [];
  }
};

const BlogHeader = async () => {
  const t = await getTranslations('blog');
  return (
    <div className="text-center mb-16">
      <span className="inline-block px-3 py-1 text-xs font-semibold tracking-widest uppercase
        text-[#b36af9] bg-[#b36af9]/10 rounded-full border border-[#b36af9]/20 mb-4">
        {t('title')}
      </span>

      <h1 className="text-4xl sm:text-5xl font-bold tracking-tight
        text-gray-900 dark:text-white">
        {t('latestArticles')}
      </h1>

      <p className="mx-auto mt-4 max-w-2xl text-lg
        text-gray-500 dark:text-white/50">
        {t('latestArticlesDesc')}
      </p>

      <div className="mt-6 mx-auto w-16 h-px
        bg-gradient-to-r from-transparent via-[#b36af9] to-transparent" />
    </div>
  );
};

const EmptyState = async () => {
  const t = await getTranslations('blog');
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="w-16 h-16 rounded-full bg-[#b36af9]/10
        flex items-center justify-center mb-4
        ring-1 ring-[#b36af9]/20">
        <svg
          className="w-8 h-8 text-[#b36af9]"
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10l6 6v10a2 2 0 01-2 2z" />
        </svg>
      </div>
      <p className="text-lg font-medium text-gray-600 dark:text-white/60">
        {t('noPostsAvailable')}
      </p>
      <p className="text-sm text-gray-400 dark:text-white/30 mt-1">
        {t('checkBackSoon')}
      </p>
    </div>
  );
};

const BlogGrid = ({ posts }: { posts: BlogPost[] }) => (
  <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
    {posts.map((post, index) => (
      <BlogCard key={post.slug} post={post} priority={index === 0} />
    ))}
  </div>
);

const GridSkeleton = () => (
  <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
    {Array.from({ length: 6 }).map((_, i) => (
      <div
        key={i}
        className="h-72 rounded-2xl animate-pulse
          bg-gray-200 dark:bg-white/5
          ring-1 ring-gray-200 dark:ring-white/10"
      />
    ))}
  </div>
);

const BlogListingPage = async () => {
  const posts = await fetchPosts();

  return (
    <main className="relative min-h-screen
      bg-gray-50 dark:bg-[#212121]
      px-4 pt-16 pb-24 sm:px-6 lg:px-8
      transition-colors duration-300">

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2
          w-[600px] h-[300px] rounded-full blur-[140px]
          bg-[#b36af9]/5 dark:bg-[#b36af9]/8" />
        <div className="absolute bottom-0 right-0
          w-[400px] h-[400px] rounded-full blur-[160px]
          bg-transparent dark:bg-[#b36af9]/5" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        <BlogHeader />

        {posts.length === 0 ? (
          <EmptyState />
        ) : (
          <Suspense fallback={<GridSkeleton />}>
            <BlogGrid posts={posts} />
          </Suspense>
        )}
      </div>
    </main>
  );
};

export default BlogListingPage;
