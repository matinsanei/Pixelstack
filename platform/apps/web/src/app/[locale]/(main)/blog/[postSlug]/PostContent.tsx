// app/blog/[postSlug]/PostContent.tsx
"use client";

import React, { memo, useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import Image from "next/image";
import type { Components } from "react-markdown";

const FALLBACK_IMAGE = "/fallback-image.jpg";

const ALLOWED_HAST_TAGS = new Set([
  "a", "abbr", "b", "blockquote", "br", "caption", "code", "del", "details",
  "div", "em", "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6",
  "hr", "i", "img", "ins", "kbd", "li", "mark", "ol", "p", "pre", "q", "s",
  "section", "small", "span", "strong", "sub", "summary", "sup", "table",
  "tbody", "td", "th", "thead", "tr", "u", "ul",
]);

const ALLOWED_HAST_ATTRS = new Set([
  "align", "alt", "class", "className", "colSpan", "colspan", "dir", "height",
  "href", "id", "lang", "rel", "rowSpan", "rowspan", "src", "target", "title",
  "width",
]);

function isSafeUrl(raw: unknown): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("//")) return false;
  try {
    const parsed = new URL(trimmed, "https://placeholder.local");
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

function sanitizeHastTree(node: any): any {
  if (!node || typeof node !== "object") return node;
  if (node.type === "raw" || node.type === "comment") return null;

  if (node.type === "element") {
    const tag = String(node.tagName || "").toLowerCase();
    if (tag === "input") {
      const props = node.properties || {};
      const isDisabledCheckbox =
        props.type === "checkbox" &&
        (props.disabled === true || props.disabled === "" || props.disabled === "disabled");
      if (!isDisabledCheckbox) return null;
      node.properties = {
        type: "checkbox",
        disabled: true,
        ...(props.checked !== undefined ? { checked: Boolean(props.checked) } : {}),
      };
      return node;
    }
    if (!ALLOWED_HAST_TAGS.has(tag)) return null;

    const cleanProps: Record<string, any> = {};
    if (node.properties && typeof node.properties === "object") {
      for (const [key, val] of Object.entries(node.properties)) {
        const lower = key.toLowerCase();
        if (lower.startsWith("on") || !ALLOWED_HAST_ATTRS.has(key)) continue;
        if ((lower === "href" || lower === "src") && !isSafeUrl(val)) continue;
        cleanProps[key] = val;
      }
    }
    node.properties = cleanProps;
  }

  if (Array.isArray(node.children)) {
    node.children = node.children.map(sanitizeHastTree).filter(Boolean);
  }
  return node;
}

function rehypeSanitizeSafe() {
  return (tree: any) => {
    sanitizeHastTree(tree);
  };
}

interface PostContentProps {
  content: string;
  isFencedHtml: boolean;
  htmlContent: string;
}

// ── Image ─────────────────────────────────────────────────────────────────
const MarkdownImage = memo(({ src, alt }: { src?: string; alt?: string }) => {
  const imageSrc =
    typeof src === "string" && src.length > 0 ? src : FALLBACK_IMAGE;

  return (
    <figure className="my-8 group">
      <div
        className="relative w-full overflow-hidden rounded-2xl
        ring-1 ring-gray-200 dark:ring-white/10
        shadow-lg shadow-gray-200/60 dark:shadow-black/40
        transition-transform duration-300 group-hover:scale-[1.01]"
      >
        <div className="relative w-full h-72 sm:h-96">
          <Image
            src={imageSrc}
            alt={typeof alt === "string" && alt ? alt : "تصویر مقاله"}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 80vw, 768px"
          />
          <div className="absolute inset-x-0 bottom-0 h-1/4 from-black/30 to-transparent" />
        </div>
      </div>
      {typeof alt === "string" && alt && alt !== "تصویر مقاله" && (
        <figcaption className="mt-2 text-center text-xs text-gray-400 dark:text-gray-500 italic">
          {alt}
        </figcaption>
      )}
    </figure>
  );
});
MarkdownImage.displayName = "MarkdownImage";

// ── Code ──────────────────────────────────────────────────────────────────
const CodeBlock = memo(
  ({
    className,
    children,
    inline,
  }: {
    className?: string;
    children?: React.ReactNode;
    inline?: boolean;
  }) => {
    const codeContent = String(children).replace(/\n$/, "");
    const language = className?.replace("language-", "") ?? "";

    if (inline) {
      return (
        <code
          className="px-1.5 py-0.5 rounded text-sm font-mono
          text-zinc-800 dark:text-zinc-200 bg-zinc-500/10 dark:bg-white/10
          border border-zinc-500/20"
        >
          {codeContent}
        </code>
      );
    }

    return (
      <div
        className="my-6 rounded-2xl overflow-hidden
        border border-gray-200 dark:border-white/10
        shadow-md shadow-gray-200/50 dark:shadow-black/30"
      >
        {language && (
          <div
            className="flex items-center justify-between px-4 py-2
            bg-gray-100 dark:bg-[#1a1a1a]
            border-b border-gray-200 dark:border-white/10"
          >
            <span className="text-xs font-mono font-semibold text-zinc-800 dark:text-zinc-200 uppercase tracking-widest">
              {language}
            </span>
            <div className="flex gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-400/70" />
              <span className="w-3 h-3 rounded-full bg-yellow-400/70" />
              <span className="w-3 h-3 rounded-full bg-green-400/70" />
            </div>
          </div>
        )}
        <pre className="overflow-x-auto p-5 bg-gray-50 dark:bg-[#1a1a1a] m-0">
          <code
            className={`text-sm font-mono leading-relaxed text-gray-800 dark:text-gray-200 ${className ?? ""}`}
          >
            {codeContent}
          </code>
        </pre>
      </div>
    );
  }
);
CodeBlock.displayName = "CodeBlock";

// ── Blockquote ────────────────────────────────────────────────────────────
const Blockquote = memo(({ children }: { children?: React.ReactNode }) => (
  <blockquote
    className="my-6 relative pl-5 pr-4 py-4 rounded-r-2xl
    border-l-4 border-zinc-900 dark:border-white
    bg-zinc-500/5 dark:bg-zinc-500/10
    text-gray-700 dark:text-gray-300 not-italic"
  >
    <div className="absolute top-3 left-4 text-zinc-800 dark:text-zinc-200/30 text-4xl font-serif leading-none select-none">
      "
    </div>
    <div className="relative z-10">{children}</div>
  </blockquote>
));
Blockquote.displayName = "Blockquote";

// ── Table ─────────────────────────────────────────────────────────────────
const Table = memo(({ children }: { children?: React.ReactNode }) => (
  <div
    className="my-6 overflow-x-auto rounded-2xl
    border border-gray-200 dark:border-white/10
    shadow-sm shadow-gray-200/50 dark:shadow-black/20"
  >
    <table className="w-full text-sm text-left">{children}</table>
  </div>
));
Table.displayName = "Table";

const Th = memo(({ children }: { children?: React.ReactNode }) => (
  <th
    className="px-4 py-3 font-semibold text-gray-900 dark:text-white
    bg-gray-100 dark:bg-[#2a2a2a]
    border-b border-gray-200 dark:border-white/10"
  >
    {children}
  </th>
));
Th.displayName = "Th";

const Td = memo(({ children }: { children?: React.ReactNode }) => (
  <td
    className="px-4 py-3 text-gray-600 dark:text-gray-300
    border-b border-gray-100 dark:border-white/5"
  >
    {children}
  </td>
));
Td.displayName = "Td";

// ── Headings ──────────────────────────────────────────────────────────────
// Use React.ElementType instead of JSX.IntrinsicElements
const makeHeading = (level: 1 | 2 | 3 | 4 | 5 | 6) => {
  const sizes: Record<number, string> = {
    1: "text-3xl sm:text-4xl mt-10 mb-4",
    2: "text-2xl sm:text-3xl mt-8 mb-3",
    3: "text-xl sm:text-2xl mt-6 mb-2",
    4: "text-lg mt-5 mb-2",
    5: "text-base mt-4 mb-1",
    6: "text-sm mt-3 mb-1",
  };

  // Cast explicitly to React.ElementType to keep TypeScript happy
  const Tag = `h${level}` as React.ElementType;

  const HeadingComp = memo(({ children }: { children?: React.ReactNode }) => (
    <Tag
      className={`font-bold text-gray-900 dark:text-white ${sizes[level]}
        [&>a]:no-underline group flex items-center gap-2`}
    >
      {level <= 3 && (
        <span className="inline-block w-1 h-[1em] rounded-full bg-zinc-900 dark:bg-white shrink-0" />
      )}
      {children}
    </Tag>
  ));
  HeadingComp.displayName = `H${level}`;
  return HeadingComp;
};

// ── Components map (module scope) ────────────────────────────────────
const markdownComponents: Components = {
  // src from react-markdown can be string | Blob; cast it
  img: ({ src, alt }) => (
    <MarkdownImage
      src={typeof src === "string" ? src : undefined}
      alt={alt}
    />
  ),
  code: ({ className, children, ...props }) => {
    const isInline = !className && !String(children).includes("\n");
    return (
      <CodeBlock className={className} inline={isInline} {...props}>
        {children}
      </CodeBlock>
    );
  },
  blockquote: ({ children }) => <Blockquote>{children}</Blockquote>,
  table: ({ children }) => <Table>{children}</Table>,
  th: ({ children }) => <Th>{children}</Th>,
  td: ({ children }) => <Td>{children}</Td>,
  h1: makeHeading(1),
  h2: makeHeading(2),
  h3: makeHeading(3),
  h4: makeHeading(4),
  h5: makeHeading(5),
  h6: makeHeading(6),
  a: ({ href, children }) => (
    <a
      href={href}
      target={href?.startsWith("http") ? "_blank" : undefined}
      rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      className="text-zinc-800 dark:text-zinc-200 underline underline-offset-2 decoration-zinc-400/40 dark:decoration-zinc-600/40
        hover:decoration-zinc-900 dark:hover:decoration-white transition-colors duration-150"
    >
      {children}
    </a>
  ),
  ul: ({ children }) => (
    <ul className="my-4 space-y-1.5 list-none pl-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 space-y-1.5 list-decimal list-inside">{children}</ol>
  ),
  li: ({ children }) => (
    <li className="flex items-start gap-2 text-gray-600 dark:text-gray-300">
      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-white shrink-0" />
      <span>{children}</span>
    </li>
  ),
  hr: () => (
    <div className="my-8 flex items-center gap-3">
      <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-white" />
      <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
    </div>
  ),
  p: ({ children }) => (
    <p className="my-4 leading-8 text-gray-600 dark:text-gray-300">
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong className="font-bold text-gray-900 dark:text-gray-100">
      {children}
    </strong>
  ),
  em: ({ children }) => (
    <em className="italic text-gray-700 dark:text-gray-300">{children}</em>
  ),
};

// ── FencedHtml ────────────────────────────────────────────────────────────
const FencedHtmlContent = memo(({ html }: { html: string }) => {
  const [safeHtml, setSafeHtml] = useState("");
  useEffect(() => {
    setSafeHtml(DOMPurify.sanitize(html, { USE_PROFILES: { html: true } }));
  }, [html]);
  return (
    <div
      className="prose prose-lg dark:prose-invert max-w-none custom-html-content"
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
});
FencedHtmlContent.displayName = "FencedHtmlContent";

// ── Main ──────────────────────────────────────────────────────────────────
const PostContent: React.FC<PostContentProps> = memo(
  ({ content, isFencedHtml, htmlContent }) => {
    const remarkPlugins = useMemo(() => [remarkGfm, remarkBreaks], []);
    const rehypePlugins = useMemo(() => [rehypeRaw, rehypeSanitizeSafe], []);

    if (isFencedHtml && htmlContent) {
      return <FencedHtmlContent html={htmlContent} />;
    }

    return (
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={markdownComponents}
      >
        {content}
      </ReactMarkdown>
    );
  }
);
PostContent.displayName = "PostContent";

export default PostContent;
