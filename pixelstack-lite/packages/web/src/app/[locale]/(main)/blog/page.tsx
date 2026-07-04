// app/blog/page.tsx
import React, { memo, Suspense } from 'react';
import { getBlogPosts, BlogPost } from '@/features/blog/services/blog.api.service';
import BlogCard from '@/features/blog/BlogCard';

// ─── Data Fetching ────────────────────────────────────────────────────────────
const fetchPosts = async (): Promise<BlogPost[]> => {
  try {
    return await getBlogPosts();
  } catch {
    return [];
  }
};

// ─── Sub-components (memo → no unnecessary re-renders on client boundaries) ──

const BlogHeader = memo(() => (
  <div className="text-center mb-16">
    <span className="inline-block px-3 py-1 text-xs font-semibold tracking-widest uppercase
      text-[#b36af9] bg-[#b36af9]/10 rounded-full border border-[#b36af9]/20 mb-4">
      Blog
    </span>

    <h1 className="text-4xl sm:text-5xl font-bold tracking-tight
      text-gray-900 dark:text-white">
      Latest{' '}
      <span className="text-transparent bg-clip-text
        bg-gradient-to-r from-[#b36af9] to-[#d4a8ff]">
        Articles
      </span>
    </h1>

    <p className="mx-auto mt-4 max-w-2xl text-lg
      text-gray-500 dark:text-white/50">
      Follow our latest articles, guides, and industry updates here.
    </p>

    {/* Divider */}
    <div className="mt-6 mx-auto w-16 h-px
      bg-gradient-to-r from-transparent via-[#b36af9] to-transparent" />
  </div>
));
BlogHeader.displayName = 'BlogHeader';

// ─── Empty State ──────────────────────────────────────────────────────────────
const EmptyState = memo(() => (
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
      No blog posts available yet.
    </p>
    <p className="text-sm text-gray-400 dark:text-white/30 mt-1">
      Check back soon for new content.
    </p>
  </div>
));
EmptyState.displayName = 'EmptyState';

// ─── Card Grid ────────────────────────────────────────────────────────────────
// Isolated so Suspense can wrap only the grid, not the whole page
const BlogGrid = memo(({ posts }: { posts: BlogPost[] }) => (
  <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
    {posts.map((post, index) => (
      <BlogCard key={post.slug} post={post} priority={index === 0} />
    ))}
  </div>
));
BlogGrid.displayName = 'BlogGrid';

// ─── Skeleton (shown while Suspense resolves) ─────────────────────────────────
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

// ─── Page ─────────────────────────────────────────────────────────────────────
const BlogListingPage = async () => {
  const posts = await fetchPosts();

  return (
    <main className="relative min-h-screen
      bg-gray-50 dark:bg-[#212121]
      px-4 pt-16 pb-24 sm:px-6 lg:px-8
      transition-colors duration-300">

      {/* Ambient glow — pointer-events-none so it never blocks clicks */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden -z-10"
        aria-hidden="true"
      >
        {/* Light mode: subtle warm tint */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2
          w-[600px] h-[300px] rounded-full blur-[140px]
          bg-[#b36af9]/5 dark:bg-[#b36af9]/8" />
        {/* Dark mode: second glow bottom-right */}
        <div className="absolute bottom-0 right-0
          w-[400px] h-[400px] rounded-full blur-[160px]
          bg-transparent dark:bg-[#b36af9]/5" />
      </div>

      <div className="relative mx-auto max-w-7xl">
        <BlogHeader />

        {posts.length === 0 ? (
          <EmptyState />
        ) : (
          // Suspense boundary: skeleton shows until BlogGrid hydrates
          <Suspense fallback={<GridSkeleton />}>
            <BlogGrid posts={posts} />
          </Suspense>
        )}
      </div>
    </main>
  );
};

export default BlogListingPage;
