// app/blog/page.tsx
import React from 'react';
import { logger } from '@/lib/logger';
import { getBlogPosts, BlogPost } from '@/services/blog.api.service';
import BlogPostCard from '@/components/blog/BlogPostCard';

const fetchPosts = async () => {
  try {
    const posts: BlogPost[] = await getBlogPosts();
    logger.log('Fetched posts:', posts); // دیباگ
    return posts || [];
  } catch (error) {
    console.error('Error fetching posts:', error);
    return [];
  }
};

const BlogListingPage = async () => {
  const posts = await fetchPosts();

  if (posts.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500">
        هیچ مقاله‌ای یافت نشد.
      </div>
    );
  }

  return (
    <div className="relative bg-gray-50 px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24 lg:pb-28">
      <div className="relative mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">وبلاگ ما</h2>
          <p className="mx-auto mt-3 max-w-2xl text-xl text-gray-500 sm:mt-4">
            آخرین مقالات، راهنماها و اخبار دنیای ما را در اینجا دنبال کنید.
          </p>
        </div>
        <div className="mx-auto mt-12 grid max-w-lg gap-8 lg:max-w-none lg:grid-cols-3">
          {posts.map((post) => (
            <BlogPostCard key={post.slug} post={post} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default BlogListingPage;