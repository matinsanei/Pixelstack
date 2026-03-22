// src/components/page-blocks/BlogSection.tsx

import React from "react";
import BlogPostCard from "../../components/blog/BlogPostCard";

/**
 * Blog post data structure compatible with BlogPostCard.
 * Designed for strict type safety and predictable rendering.
 */
interface PostData {
  slug: string;
  title: string;
  excerpt: string;
  author: {
    name: string;
  };
  publishedDate: string;
  coverImage?: {
    url: string;
    formats?: {
      thumbnail?: {
        url: string;
      };
    };
  };
}

interface BlogSectionProps {
  title: string;
  description: string;
  posts: PostData[];
}

/**
 * BlogSection
 *
 * Renders a blog preview section containing up to three recent posts.
 * This component is typically used on landing or marketing pages
 * to highlight editorial content and drive users to the blog.
 */
const BlogSection: React.FC<BlogSectionProps> = ({
  title,
  description,
  posts,
}) => {
  return (
    <div className="relative bg-gray-50 px-4 pt-16 pb-20 sm:px-6 lg:px-8">
      <div className="relative mx-auto max-w-7xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
            {title}
          </h2>

          <p className="mx-auto mt-3 max-w-2xl text-xl text-gray-500 sm:mt-4">
            {description}
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-lg gap-8 lg:max-w-none lg:grid-cols-3">
          {posts?.slice(0, 3).map((post) => (
            <BlogPostCard key={post.slug} post={post} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default BlogSection;