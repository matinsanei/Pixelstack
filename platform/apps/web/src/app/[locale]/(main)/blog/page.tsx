import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getBlogPosts, BlogPost } from '@/features/blog/services/blog.api.service';
import BlogCard from '@/features/blog/BlogCard';
import Icon from '@/shared/ui/AppIcon';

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
    <section className="relative pt-16 sm:pt-20 lg:pt-24 pb-12 sm:pb-16">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Tag */}
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-50 dark:bg-white/5 border border-purple-200 dark:border-white/10 backdrop-blur-sm text-xs font-bold tracking-widest uppercase text-purple-600 dark:text-purple-400 shadow-[0_0_15px_rgba(124,58,237,0.08)] dark:shadow-[0_0_15px_rgba(124,58,237,0.15)]">
          {t('title')}
        </div>

        {/* Title */}
        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tighter leading-[0.95] text-gray-900 dark:text-white break-words">
          {t('latestArticles')}
        </h1>

        {/* Subtitle */}
        <p className="text-gray-500 dark:text-gray-500 text-sm sm:text-base max-w-2xl font-bold leading-relaxed">
          {t('latestArticlesDesc')}
        </p>
      </div>

      {/* Divider */}
      <div className="mt-10 sm:mt-12 h-px bg-gradient-to-r rtl:bg-gradient-to-l from-purple-200 dark:from-purple-900/50 via-purple-300 dark:via-purple-800/30 to-transparent" />
    </section>
  );
};

const EmptyState = async () => {
  const t = await getTranslations('blog');
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="w-16 h-16 rounded-full bg-purple-500/10
        flex items-center justify-center mb-4
        ring-1 ring-purple-500/20">
        <Icon name="Book" className="w-8 h-8 text-purple-500 dark:text-purple-400" />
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
      bg-gray-50 dark:bg-[#050505]
      transition-colors duration-300">

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2
          w-[600px] h-[300px] rounded-full blur-[140px]
          bg-purple-500/5 dark:bg-purple-500/10" />
        <div className="absolute bottom-0 right-0
          w-[400px] h-[400px] rounded-full blur-[160px]
          bg-transparent dark:bg-purple-500/5" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-24">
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
