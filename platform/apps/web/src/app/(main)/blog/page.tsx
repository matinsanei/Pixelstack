// app/blog/page.tsx
import React from "react";
import { logger } from "@/lib/logger";
import { getBlogPosts, BlogPost } from "@/features/blog/services/blog.api.service";
import BlogPostCard from "@/features/blog/BlogPostCard";

/**
 * Fetch blog posts from the API layer.
 * Returns an empty array if the request fails to keep the UI stable.
 */
const fetchPosts = async (): Promise<BlogPost[]> => {
  try {
    const posts: BlogPost[] = await getBlogPosts();
    logger.log("Fetched blog posts:", posts);
    return posts || [];
  } catch (error) {
    console.error("Error fetching blog posts:", error);
    return [];
  }
};

const BlogListingPage = async () => {
  const posts = await fetchPosts();

  if (posts.length === 0) {
    return (
      <div className="text-center py-20 text-gray-500">
        No blog posts available.
      </div>
    );
  }

  return (
    <div className="relative bg-gray-50 px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24 lg:pb-28">
      <div className="relative mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
            Our Blog
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-xl text-gray-500 sm:mt-4">
            Follow our latest articles, guides, and industry updates here.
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