// app/blog/[postSlug]/page.tsx
import React, { memo } from "react";
import Image from "next/image";
import type { Metadata } from "next";
import { getPostBySlug, BlogPost } from "@/features/blog/services/blog.api.service";
import PostContent from "./PostContent";

const FALLBACK_IMAGE = "/images/fallback-blog.jpg";

interface PostPageProps {
  params: Promise<{ postSlug: string }>;
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { postSlug } = await params;
  const post = await getPostBySlug(postSlug);
  if (!post) return { title: "Post Not Found" };
  return {
    title: post.title,
    description: post.excerpt || "No summary available for this article.",
    openGraph: {
      title: post.title,
      description: post.excerpt || "",
      images: [{ url: post.coverImage?.url || FALLBACK_IMAGE, width: 1200, height: 630 }],
    },
  };
}

// ── sub-components (memo برای جلوگیری از re-render غیرضروری) ──────────────

const HeroImage = memo(({ src, alt }: { src: string; alt: string }) => (
  <div className="relative w-full h-[55vh] max-h-[560px] overflow-hidden">
    <Image
      src={src}
      alt={alt}
      fill
      className="object-cover"
      priority
      sizes="100vw"
    />
    {/* گرادیان نازک فقط پایین — عکس کاملاً دیده میشه */}
    <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent" />
  </div>
));
HeroImage.displayName = "HeroImage";

const PostHeader = memo(({ title, authorName, createdAt }: {
  title: string;
  authorName: string;
  createdAt: string;
}) => (
  <div className="-mt-14 relative z-10 mb-8 px-2">
    <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white [text-wrap:balance]">
      {title}
    </h1>
    <div className="mt-3 flex items-center gap-3 text-sm text-gray-500 dark:text-gray-400">
      <span className="font-semibold text-[#b36af9]">{authorName}</span>
      <span className="w-1 h-1 rounded-full bg-gray-400 dark:bg-gray-600" />
        <time dateTime={new Date(createdAt).toISOString()}>
          {new Date(createdAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </time>

    </div><div className="mt-4 h-0.5 w-16 rounded-full bg-[#b36af9]" />
  </div>
));
PostHeader.displayName = "PostHeader";

// ── page ──────────────────────────────────────────────────────────────────

const SinglePostPage = async ({ params }: PostPageProps) => {
  const { postSlug } = await params;
  const post: BlogPost | null = await getPostBySlug(postSlug);

  if (!post) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#212121]">
        <p className="text-red-500 dark:text-red-400 text-lg">Post not found.</p>
      </div>
    );
  }

  const featureImageUrl =
    post.coverImage?.formats?.large?.url || post.coverImage?.url || FALLBACK_IMAGE;
  const content = post.content || "";
      const isFencedHtml = content.match(/^\s*```(?:html)?\s*\n(.*?)\n\s*```\s*$/s);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#212121] transition-colors duration-300">
      <HeroImage src={featureImageUrl} alt={post.title || "Featured image"} /><div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <PostHeader
          title={post.title}
          authorName={post.author?.name || "Unknown Author"}
          createdAt={post.createdAt}
        />

        {/* Content card */}
        <div className="relative rounded-2xl border border-gray-200 dark:border-white/10
          bg-white dark:bg-[#2a2a2a]
          shadow-xl shadow-gray-200/60 dark:shadow-black/40
          p-8 sm:p-10 mb-12 overflow-hidden">

          {/* گلو بنفش — دارک مود */}
          <div className="absolute -top-10 -left-10 w-56 h-56 rounded-full bg-[#b36af9]/8 blur-3xl pointer-events-none dark:block hidden" />

          <div className="relative z-10 prose prose-lg dark:prose-invert max-w-none
            prose-headings:font-bold prose-headings:text-gray-900 dark:prose-headings:text-white
            prose-p:text-gray-600 dark:prose-p:text-gray-300 prose-p:leading-relaxed
            prose-a:text-[#b36af9] prose-a:no-underline hover:prose-a:underline
            prose-strong:text-gray-900 dark:prose-strong:text-gray-100
            prose-code:text-[#b36af9] prose-code:bg-gray-100 dark:prose-code:bg-white/5 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none
            prose-pre:bg-gray-50 dark:prose-pre:bg-[#1a1a1a] prose-pre:border prose-pre:border-gray-200 dark:prose-pre:border-white/10
            prose-blockquote:border-l-[#b36af9] prose-blockquote:bg-gray-50 dark:prose-blockquote:bg-white/5 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
            prose-img:rounded-xl prose-img:shadow-lg prose-img:mx-auto
            prose-li:text-gray-600 dark:prose-li:text-gray-300
            prose-hr:border-gray-200 dark:prose-hr:border-white/10">
            <PostContent
              content={content}
              isFencedHtml={!!isFencedHtml}
              htmlContent={isFencedHtml ? isFencedHtml[1] : ""}
            />
          </div>
        </div>

        <div className="pb-12 text-center">
          <a
            href="/blog"
            className="inline-flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-[#b36af9] dark:hover:text-[#b36af9] transition-colors duration-200"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Blog
          </a>
        </div>
      </div>
    </div>
  );
};

export default SinglePostPage;
