
import React from "react";
import Image from "next/image";
import type { Metadata } from "next";

import { getPostBySlug, BlogPost } from "@/features/blog/services/blog.api.service";
import { getStrapiMediaUrl } from "../../../../lib/strapi";
import PostContent from "./PostContent";

/**
 * ======================================================
 * Blog Post Page — PixelStack Enterprise Platform
 * Developed & maintained by PixelStack
 * ======================================================
 *
 * Notes:
 * - Server-side pages use STRAPI_API_URL from environment variables.
 * - No hardcoded localhost fallbacks are allowed in production.
 * - Media URLs are resolved using getStrapiMediaUrl().
 */

const FALLBACK_IMAGE = "/images/fallback-blog.jpg";

/**
 * Page props definition for strong typing and reuse.
 */
interface PostPageProps {
  params: Promise<{
    postSlug: string;
  }>;
}

/**
 * Dynamic SEO metadata generator.
 * Runs on the server and configures page metadata
 * based on the blog post data.
 */
export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { postSlug } = await params;
  const post = await getPostBySlug(postSlug);

  if (!post) {
    return {
      title: "Post Not Found",
    };
  }

  return {
    title: post.title,
    description: post.excerpt || "No summary available for this article.",
    openGraph: {
      title: post.title,
      description: post.excerpt || "",
      images: [
        {
          url: post.imageUrl
            ? post.imageUrl.startsWith("/")
              ? getStrapiMediaUrl(post.imageUrl) || FALLBACK_IMAGE
              : post.imageUrl
            : FALLBACK_IMAGE,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

/**
 * Single blog post page component.
 */
const SinglePostPage = async ({ params }: PostPageProps) => {
  const { postSlug } = await params;
  const post: BlogPost | null = await getPostBySlug(postSlug);

  if (!post) {
    return (
      <div className="text-center py-20 text-red-600">
        Post not found.
      </div>
    );
  }

  /**
   * Resolve the featured image with fallback support.
   */
  const featureImageUrl = post.imageUrl
    ? post.imageUrl.startsWith("/")
      ? getStrapiMediaUrl(post.imageUrl) || FALLBACK_IMAGE
      : post.imageUrl
    : FALLBACK_IMAGE;

  /**
   * Content processing logic
   * Detects fenced HTML blocks if present.
   */
  const content = post.content || "";
  const isFencedHtml = content.match(/^\s*```(?:html)?\s*\n(.*?)\n\s*```\s*$/s);

  return (
    <div className="bg-white py-12 px-4 sm:px-6 lg:px-8 mt-10">
      <div className="max-w-3xl mx-auto">
        <header>
          <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">
            {post.title}
          </h1>

          <div className="mt-4 flex items-center text-sm text-gray-500">
            <span>By {post.author?.name || "Unknown Author"}</span>
            <span className="mx-2">&middot;</span>
            <time>
              {new Date(post.createdAt).toLocaleDateString("fa-IR")}
            </time>
          </div>
        </header>

        <div className="mt-8 relative w-full aspect-[16/9] rounded-lg shadow-lg overflow-hidden">
          <Image
            src={featureImageUrl}
            alt={post.title || "Featured image"}
            fill
            style={{ objectFit: "cover" }}
            sizes="(max-width: 768px) 100vw, 768px"
            priority
          />
        </div>

        <div className="mt-8 prose prose-lg max-w-none">
          <PostContent
            content={content}
            isFencedHtml={!!isFencedHtml}
            htmlContent={isFencedHtml ? isFencedHtml[1] : ""}
          />
        </div>
      </div>
    </div>
  );
};

export default SinglePostPage;