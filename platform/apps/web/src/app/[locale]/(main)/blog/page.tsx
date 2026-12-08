import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getBlogPosts, BlogPost } from '@/features/blog/services/blog.api.service';
import BlogCard from '@/features/blog/BlogCard';
import Icon from '@/shared/ui/AppIcon';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'blog' });
  return {
    title: t('title'),
    description: t('latestArticlesDesc'),
    openGraph: {
      title: t('title'),
      description: t('latestArticlesDesc'),
    },
  };
}

const fetchPosts = async (locale: string): Promise<BlogPost[]> => {
  try {
    return await getBlogPosts(locale);
  } catch {
    return [];
  }
};

const BlogHeader = async ({ locale }: { locale: string }) => {
  const t = await getTranslations({ locale, namespace: 'blog' });
  return (
    <section className="relative pt-16 sm:pt-20 lg:pt-24 pb-12 sm:pb-16">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Tag */}
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-zinc-50 dark:bg-white/5 border border-zinc-200 dark:border-white/10 backdrop-blur-sm text-xs font-bold tracking-widest uppercase text-zinc-900 dark:text-white shadow-[0_0_15px_rgba(0,0,0,0.08)] dark:shadow-[0_0_15px_rgba(0,0,0,0.15)]">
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
      <div className="mt-10 sm:mt-12 h-px rtl: from-purple-200 dark:from-purple-900/50 via-purple-300 dark:via-purple-800/30 to-transparent" />
    </section>
  );
};

const EmptyState = async ({ locale }: { locale: string }) => {
  const t = await getTranslations({ locale, namespace: 'blog' });
  return (
    <div className="flex flex-col items-center justify-center py-32 text-center">
      <div className="w-16 h-16 rounded-full bg-zinc-900/10
        flex items-center justify-center mb-4
        ring-1 ring-zinc-400/20">
        <Icon name="Book" className="w-8 h-8 text-zinc-700 dark:text-white" />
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

const BlogListingPage = async ({
  params,
}: {
  params: Promise<{ locale: string }>;
}) => {
  const { locale } = await params;
  setRequestLocale(locale);
  const posts = await fetchPosts(locale);

  return (
    <main className="relative min-h-screen
      bg-gray-50 dark:bg-[#050505]
      transition-colors duration-300">

      <div className="pointer-events-none fixed inset-0 overflow-hidden -z-10" aria-hidden="true">
        <div className="absolute top-0 left-1/2 -translate-x-1/2
          w-[600px] h-[300px] rounded-full blur-[140px]
          bg-zinc-900/5 dark:bg-white/10" />
        <div className="absolute bottom-0 right-0
          w-[400px] h-[400px] rounded-full blur-[160px]
          bg-transparent dark:bg-white/5" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-24">
        <BlogHeader locale={locale} />

        {posts.length === 0 ? (
          <EmptyState locale={locale} />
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
