// src/components/page-blocks/BlogSection.tsx

import React from "react";
import Link from "next/link";
import BlogPostCard from "@/features/blog/BlogPostCard";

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
  description?: string;
  posts: PostData[];
  viewAllLink?: string;
  viewAllLabel?: string;
}

const BlogSection: React.FC<BlogSectionProps> = ({
  title,
  description,
  posts,
  viewAllLink = "/blog",
  viewAllLabel = "مشاهده همه یادداشت‌ها",
}) => {
  if (!posts || posts.length === 0) return null;

  const visiblePosts = posts.slice(0, 3);

  return (
    <section className="relative bg-alabaster px-5 py-16 sm:px-8 lg:px-12 border-t border-hairline">
      <div className="relative mx-auto max-w-7xl">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-8 border-b border-hairline">
          <div className="text-start max-w-2xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold leading-[1.2] rtl:leading-[1.4] rtl:tracking-normal text-forest-ink">
              {title}
            </h2>
            {description && (
              <p className="mt-2 text-sm sm:text-base leading-[1.7] text-muted-olive">
                {description}
              </p>
            )}
          </div>
          {viewAllLink && (
            <Link
              href={viewAllLink}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-moss-ink border-b border-moss-ink/60 hover:border-moss-ink pb-0.5 self-start sm:self-auto shrink-0 transition-colors"
            >
              <span>{viewAllLabel}</span>
              <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
            </Link>
          )}
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {visiblePosts[0] && (
            <div className="lg:col-span-7">
              <BlogPostCard post={visiblePosts[0]} priority />
            </div>
          )}
          {visiblePosts.length > 1 && (
            <div className="lg:col-span-5 flex flex-col divide-y divide-hairline">
              {visiblePosts.slice(1).map((post) => (
                <div key={post.slug} className="py-6 first:pt-0 last:pb-0">
                  <BlogPostCard post={post} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default BlogSection;