// app/blog/[postSlug]/PostContent.tsx
"use client";

import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Image from "next/image";

const FALLBACK_IMAGE = "/fallback-image.jpg";

interface PostContentProps {
  content: string;
  isFencedHtml: boolean;
  htmlContent: string;
}

const isImageUrl = (value: unknown): value is string => {
  return typeof value === "string" && value.length > 0;
};

const PostContent: React.FC<PostContentProps> = ({
  content,
  isFencedHtml,
  htmlContent,
}) => {
  if (isFencedHtml && htmlContent) {
    return (
      <div
        className="prose prose-lg prose-indigo mx-auto custom-html-content"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    );
  }

  return (
    <div className="prose prose-lg prose-indigo mx-auto">
      <ReactMarkdown
        remarkPlugins={[remarkGfm as any]}
        components={{
          img: ({ src, alt }) => {
            const imageSrc = isImageUrl(src) ? src : FALLBACK_IMAGE;

            return (
              <div className="relative w-full h-80 my-4 rounded-lg overflow-hidden">
                <Image
                  src={imageSrc}
                  alt={typeof alt === "string" ? alt : "Image"}
                  fill
                  style={{ objectFit: "cover" }}
                  sizes="(max-width: 768px) 100vw, 768px"
                />
              </div>
            );
          },
          code: ({ className, children, ...props }) => {
            const isInline = !className;
            const codeContent = String(children).replace(/\n$/, "");

            if (isInline) {
              return <code {...props}>{codeContent}</code>;
            }

            return (
              <pre className="bg-gray-100 p-4 rounded-md overflow-x-auto">
                <code className={className} {...props}>
                  {codeContent}
                </code>
              </pre>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default PostContent;