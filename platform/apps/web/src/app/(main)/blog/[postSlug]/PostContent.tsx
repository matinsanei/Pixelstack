// app/blog/[postSlug]/PostContent.tsx
"use client";

import React, { useMemo } from "react";
import { logger } from "@/lib/logger";
import ReactMarkdown, { Components } from "react-markdown";
import { getStrapiMediaUrl } from "../../../../lib/strapi";
import remarkGfm from "remark-gfm";
import DOMPurify from "dompurify";
import Image from "next/image";

/**
 * PixelStack Blog Rendering Engine
 * Developed and maintained by PixelStack
 *
 * This component safely renders blog content coming from the CMS.
 * It supports two formats:
 * 1. Raw HTML content (sanitized before rendering)
 * 2. Markdown content with enhanced rendering features
 */

const FALLBACK_IMAGE = "/fallback-image.jpg";

interface RenderSafeHTMLProps {
  htmlContent: string;
  className?: string;
}

/**
 * Safely renders HTML content from the CMS.
 * - Rewrites relative image URLs to full Strapi media URLs
 * - Sanitizes HTML to prevent XSS attacks
 */
const RenderSafeHTML: React.FC<RenderSafeHTMLProps> = ({
  htmlContent,
  className,
}) => {
  const processedHtml = useMemo(() => {
    const replacedHtml = htmlContent.replace(
      /(<img[^>]+src=["'])(\/[^"']+)(["'][^>]*>)/gi,
      (match, p1, p2, p3) =>
        `${p1}${getStrapiMediaUrl(p2) || p2}${p3}`
    );

    logger.log("[RenderSafeHTML] Processed HTML:", replacedHtml);
    return replacedHtml;
  }, [htmlContent]);

  const sanitizedHtml = useMemo(() => {
    const DOMPurifyInstance =
      (DOMPurify as { default?: typeof DOMPurify }).default || DOMPurify;

    const sanitized = DOMPurifyInstance.sanitize(processedHtml, {
      ADD_TAGS: ["style", "img"],
      ADD_ATTR: ["class", "style", "id", "align", "width", "height", "src", "alt"],
      FORBID_ATTR: ["onerror", "onload", "onclick"],
    });

    logger.log("[RenderSafeHTML] Sanitized HTML:", sanitized);
    return sanitized;
  }, [processedHtml]);

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
};

interface PostContentProps {
  content: string;
  isFencedHtml: boolean;
  htmlContent: string;
}

/**
 * Main blog content renderer.
 *
 * Behavior:
 * - If `isFencedHtml` is true → render sanitized HTML block.
 * - Otherwise → render Markdown with custom components.
 */
const PostContent: React.FC<PostContentProps> = ({
  content,
  isFencedHtml,
  htmlContent,
}) => {
  logger.log("[PostContent] isFencedHtml:", isFencedHtml, "htmlContent:", htmlContent);

  return (
    <>
      {isFencedHtml ? (
        <RenderSafeHTML
          htmlContent={htmlContent}
          className="prose prose-lg prose-indigo mx-auto custom-html-content"
        />
      ) : (
        <div className="prose prose-lg prose-indigo mx-auto">
          <ReactMarkdown
            remarkPlugins={[remarkGfm as never]}
            components={{
              img: ({ ...props }) => {
                let finalSrc = FALLBACK_IMAGE;

                if (typeof props.src === "string") {
                  finalSrc = props.src.startsWith("/")
                    ? getStrapiMediaUrl(props.src) || props.src
                    : props.src;
                }

                logger.log("[ReactMarkdown] Image src:", finalSrc);

                return (
                  <div className="relative w-full h-80 my-4 rounded-lg overflow-hidden">
                    <Image
                      src={finalSrc}
                      alt={props.alt || "Image"}
                      fill
                      style={{ objectFit: "cover" }}
                      sizes="(max-width: 768px) 100vw, 768px"
                    />
                  </div>
                );
              },
              code: ({ node, ...props }) => {
                const isInline =
                  node &&
                  node.position &&
                  node.position.start.column === node.position.end.column;

                return isInline ? (
                  <code {...props}>{props.children}</code>
                ) : (
                  <pre className="bg-gray-100 p-4 rounded-md">
                    <code {...props}>{props.children}</code>
                  </pre>
                );
              },
            } as Components}
          >
            {content}
          </ReactMarkdown>
        </div>
      )}
    </>
  );
};

export default PostContent;