// app/blog/[postSlug]/page.tsx
import React, { memo } from "react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getPostBySlug, BlogPost } from "@/features/blog/services/blog.api.service";
import { WEBSITE_URL } from "@/config/domains";
import { fetchPostForPreview } from "@/lib/draft-helpers";
import PostContent from "./PostContent";
import PostHeroImage from "./PostHeroImage";

export const dynamic = 'force-dynamic';

const FALLBACK_IMAGE = "/images/fallback-blog.jpg";

interface PostPageProps {
  params: Promise<{ locale: string; postSlug: string }>;
  searchParams: Promise<{ t?: string; exp?: string; sig?: string }>;
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { locale, postSlug } = await params;
  const t = await getTranslations({ locale, namespace: "blog" });
  const post = await getPostBySlug(postSlug, locale);
  const siteUrl = WEBSITE_URL;
  if (!post) return { title: t("noPosts") };
  return {
    title: post.title,
    description: post.excerpt || t("checkBackSoon"),
    alternates: {
      canonical: `${siteUrl}/blog/${postSlug}`,
    },
    openGraph: {
      title: post.title,
      description: post.excerpt || "",
      images: [{ url: post.coverImage?.url || FALLBACK_IMAGE, width: 1200, height: 630 }],
    },
  };
}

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
      <span className="font-semibold text-zinc-800 dark:text-zinc-200">{authorName}</span>
      <span className="w-1 h-1 rounded-full bg-gray-400 dark:bg-gray-600" />
        <time dateTime={new Date(createdAt).toISOString()}>
          {new Date(createdAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
        </time>

    </div><div className="mt-4 h-0.5 w-16 rounded-full bg-zinc-900 dark:bg-white" />
  </div>
));
PostHeader.displayName = "PostHeader";

const SinglePostPage = async ({ params, searchParams }: PostPageProps) => {
  const { postSlug } = await params;
  const t = await getTranslations("blog");
  const sp = (await searchParams) || {};
  const proof = {
    t: Array.isArray(sp.t) ? sp.t[0] : sp.t,
    exp: Array.isArray(sp.exp) ? sp.exp[0] : sp.exp,
    sig: Array.isArray(sp.sig) ? sp.sig[0] : sp.sig,
  };
  const previewPost = await fetchPostForPreview(postSlug, proof);
  const post: BlogPost | null = previewPost || await getPostBySlug(postSlug);

  if (!post) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#212121]">
        <p className="text-red-500 dark:text-red-400 text-lg">{t("noPosts")}</p>
      </div>
    );
  }

  const featureImageUrl =
    post.coverImage?.formats?.large?.url || post.coverImage?.url || FALLBACK_IMAGE;
  const content = post.content || "";
      const isFencedHtml = content.match(/^\s*```(?:html)?\s*\n(.*?)\n\s*```\s*$/s);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#212121] transition-colors duration-300">
      <PostHeroImage coverImage={post.coverImage} alt={post.title || "Featured image"} /><div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <PostHeader
          title={post.title}
          authorName={post.author?.name || t("uncategorized", { defaultMessage: "Unknown Author" })}
          createdAt={post.createdAt}
        />

        {/* Content card */}
        <div className="relative rounded-2xl border border-gray-200 dark:border-white/10
          bg-white dark:bg-[#2a2a2a]
          shadow-xl shadow-gray-200/60 dark:shadow-black/40
          p-8 sm:p-10 mb-12 overflow-hidden">

          <div className="absolute -top-10 -left-10 w-56 h-56 rounded-full bg-zinc-500/8 blur-3xl pointer-events-none dark:block hidden" />

          <div className="relative z-10 prose prose-lg dark:prose-invert max-w-none
            prose-headings:font-bold prose-headings:text-gray-900 dark:prose-headings:text-white
            prose-p:text-gray-600 dark:prose-p:text-gray-300 prose-p:leading-relaxed
            prose-a:text-zinc-800 dark:prose-a:text-zinc-200 prose-a:no-underline hover:prose-a:underline
            prose-strong:text-gray-900 dark:prose-strong:text-gray-100
            prose-code:text-zinc-800 dark:prose-code:text-zinc-200 prose-code:bg-gray-100 dark:prose-code:bg-white/5 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none
            prose-pre:bg-gray-50 dark:prose-pre:bg-[#1a1a1a] prose-pre:border prose-pre:border-gray-200 dark:prose-pre:border-white/10
            prose-blockquote:border-l-zinc-300 dark:prose-blockquote:border-l-zinc-700 prose-blockquote:bg-gray-50 dark:prose-blockquote:bg-white/5 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg prose-blockquote:not-italic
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
            className="inline-flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400 hover:text-zinc-900 dark:hover:text-white transition-colors duration-200"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            {t("backToList")}
          </a>
        </div>
      </div>
    </div>
  );
};

export default SinglePostPage;
