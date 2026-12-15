"use client";

import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import { useTranslations } from "next-intl";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import type { Components } from "react-markdown";
import Icon from "@/shared/ui/AppIcon";
import Reviews from "./Reviews";

export interface Specification {
  label: string;
  value: string;
}

export interface ProductTabsProductType {
  slug?: string;
  fullDescription?: string | object;
  specifications?: Specification[];
  shippingInfo?: string;
}

interface ProductTabsProps {
  product?: ProductTabsProductType;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const safeHref = (raw?: string): string => {
  if (!raw) return "#";
  const trimmed = raw.trim();
  if (!trimmed) return "#";
  if (
    trimmed.startsWith("#") ||
    (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\"))
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
      ? parsed.toString()
      : "#";
  } catch {
    return "#";
  }
};

const safeImgSrc = (raw?: string): string => {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.includes("\\")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
};

const sanitizeHtmlFragment = (html: string): string => {
  if (!html) return "";
  if (typeof window !== "undefined") {
    return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
  }
  return html
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|base|meta|link)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|base|meta|link)\b[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");
};

const ALLOWED_HAST_TAGS = new Set([
  "a", "abbr", "b", "blockquote", "br", "caption", "code", "del", "details",
  "div", "em", "figcaption", "figure", "h1", "h2", "h3", "h4", "h5", "h6",
  "hr", "i", "img", "input", "ins", "kbd", "li", "mark", "ol", "p", "pre",
  "q", "s", "section", "small", "span", "strong", "sub", "summary", "sup",
  "table", "tbody", "td", "th", "thead", "tr", "u", "ul",
]);

const ALLOWED_HAST_ATTRS = new Set([
  "align", "alt", "checked", "class", "classname", "colspan", "dir",
  "disabled", "height", "href", "id", "lang", "rel", "rowspan", "src",
  "target", "title", "type", "width",
]);

const rehypeSanitizeSafe = () => (tree: any) => {
  const walk = (node: any): any => {
    if (!node || typeof node !== "object") return node;
    if (node.type === "raw" || node.type === "comment") return null;
    if (node.type === "element") {
      const tag = String(node.tagName || "").toLowerCase();
      if (!ALLOWED_HAST_TAGS.has(tag)) return null;
      const props = node.properties ?? {};
      const cleanProps: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(props)) {
        const lower = k.toLowerCase();
        if (lower.startsWith("on") || !ALLOWED_HAST_ATTRS.has(lower)) continue;
        if (lower === "href") {
          cleanProps[k] = safeHref(typeof v === "string" ? v : "");
          continue;
        }
        if (lower === "src") {
          cleanProps[k] = safeImgSrc(typeof v === "string" ? v : "");
          continue;
        }
        cleanProps[k] = v;
      }
      if (tag === "input" && cleanProps.type !== "checkbox") return null;
      node.properties = cleanProps;
    }
    if (Array.isArray(node.children)) {
      node.children = node.children.map(walk).filter(Boolean);
    }
    return node;
  };
  walk(tree);
};

// ─── Normalize any description shape into a Markdown string ────────────────
// Accepts:
//  - EditorJS JSON ({ blocks: [...] }) — Saleor's native rich-text format
//  - Tiptap-like doc JSON ({ type: 'doc', content: [...] })
//  - Markdown / HTML / plain-text strings
const editorJsBlocksToMarkdown = (blocks: any[]): string => {
  return blocks
    .map((block: any) => {
      const data = block?.data ?? {};
      switch (block?.type) {
        case "paragraph":
          return (data.text ?? "").trim();
        case "header": {
          const level = Math.min(Math.max(data.level || 2, 1), 6);
          return `${"#".repeat(level)} ${(data.text ?? "").trim()}`;
        }
        case "list": {
          const items: string[] = Array.isArray(data.items) ? data.items : [];
          if (data.style === "ordered") {
            return items.map((item: string, i: number) => `${i + 1}. ${item}`).join("\n");
          }
          return items
            .map((item: string) => {
              if (typeof item === "string") return `- ${item}`;
              // Nested checklist-style items { content, items }
              const content = (item as any)?.content ?? "";
              const nested = ((item as any)?.items ?? [])
                .map((n: string) => `\n  - ${n}`)
                .join("");
              return `- ${content}${nested}`;
            })
            .join("\n");
        }
        case "checklist": {
          const items: any[] = Array.isArray(data.items) ? data.items : [];
          return items
            .map((item: any) => `- [${item?.checked ? "x" : " "}] ${item?.text ?? ""}`)
            .join("\n");
        }
        case "quote":
          return `> ${(data.text ?? "").trim()}${data.caption ? `\n> — ${data.caption}` : ""}`;
        case "warning":
          return `> **${(data.title ?? "").trim()}**\n>\n> ${(data.message ?? "").trim()}`;
        case "code":
          return `\`\`\`${data.language ?? ""}\n${data.code ?? ""}\n\`\`\``;
        case "table": {
          const rows: string[][] = Array.isArray(data.content)
            ? data.content
            : Array.isArray(data.rows)
              ? data.rows
              : [];
          if (!rows.length) return "";
          const withHeader = data.withHeadings !== false;
          const head = rows[0];
          const body = withHeader ? rows.slice(1) : rows;
          const headerRow = `| ${head.join(" | ")} |`;
          const dividerRow = `| ${head.map(() => "---").join(" | ")} |`;
          const bodyRows = body.map((r: string[]) => `| ${r.join(" | ")} |`).join("\n");
          return withHeader
            ? `${headerRow}\n${dividerRow}${bodyRows ? `\n${bodyRows}` : ""}`
            : bodyRows;
        }
        case "image": {
          const url = data.file?.url ?? data.url ?? "";
          if (!url) return "";
          return `![${data.caption ?? ""}](${url})`;
        }
        case "delimiter":
          return "---";
        case "raw":
          return sanitizeHtmlFragment((data.html ?? "").trim());
        default:
          return (data.text ?? data.caption ?? data.message ?? "").trim();
      }
    })
    .filter(Boolean)
    .join("\n\n");
};

// Tiptap-like doc JSON ({ type: 'doc', content }) → minimal HTML (rehype-raw renders it)
const saleorDocToHtml = (node: any): string => {
  if (!node) return "";
  if (node.type === "text") {
    let text = escapeHtml(String(node.text ?? ""));
    for (const mark of node.marks ?? []) {
      switch (mark.type) {
        case "bold": text = `<strong>${text}</strong>`; break;
        case "italic": text = `<em>${text}</em>`; break;
        case "underline": text = `<u>${text}</u>`; break;
        case "strike": text = `<s>${text}</s>`; break;
        case "code": text = `<code>${text}</code>`; break;
        case "link":
          text = `<a href="${escapeHtml(safeHref(mark.attrs?.href))}">${text}</a>`;
          break;
      }
    }
    return text;
  }
  const inner = (node.content ?? []).map(saleorDocToHtml).join("");
  switch (node.type) {
    case "doc": return sanitizeHtmlFragment(inner);
    case "paragraph": return `<p>${inner || "<br>"}</p>`;
    case "heading": {
      const l = Math.min(6, Math.max(1, Number(node.attrs?.level) || 2));
      return `<h${l}>${inner}</h${l}>`;
    }
    case "bulletList": return `<ul>${inner}</ul>`;
    case "orderedList": return `<ol>${inner}</ol>`;
    case "listItem": return `<li>${inner}</li>`;
    case "blockquote": return `<blockquote>${inner}</blockquote>`;
    case "codeBlock": return `<pre><code>${inner}</code></pre>`;
    case "horizontalRule": return "<hr>";
    case "hardBreak": return "<br>";
    case "image": {
      const src = safeImgSrc(node.attrs?.src);
      if (!src) return "";
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(String(node.attrs?.alt ?? ""))}" />`;
    }
    default: return inner;
  }
};

export const normalizeToMarkdown = (raw: unknown): string => {
  if (raw == null) return "";
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    // Stringified JSON (EditorJS / doc) persisted as text
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return normalizeToMarkdown(JSON.parse(trimmed));
      } catch {
        return trimmed; // not JSON — treat as markdown/plain text
      }
    }
    return trimmed;
  }
  if (typeof raw === "object") {
    const obj = raw as any;
    if (Array.isArray(obj.blocks)) return editorJsBlocksToMarkdown(obj.blocks);
    if (obj.type === "doc" && Array.isArray(obj.content)) return saleorDocToHtml(obj);
    if (typeof obj.text === "string") return obj.text;
  }
  return "";
};

// ─── Styled Markdown building blocks (purple theme + dark mode + RTL-safe) ──
const MdH1 = memo(({ children }: { children?: React.ReactNode }) => (
  <h1 className="flex items-center gap-2.5 text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-[#E6E6E6] mt-2 mb-5">
    <span className="inline-block w-1.5 h-[1.2em] rounded-full bg-zinc-900 dark:bg-[#A855F7] shrink-0" />
    {children}
  </h1>
));
MdH1.displayName = "MdH1";

const MdH2 = memo(({ children }: { children?: React.ReactNode }) => (
  <h2 className="flex items-center gap-2.5 text-xl sm:text-2xl font-bold text-gray-900 dark:text-[#E6E6E6] mt-8 mb-4">
    <span className="inline-block w-1 h-[1.1em] rounded-full bg-zinc-900 dark:bg-[#A855F7] shrink-0" />
    {children}
  </h2>
));
MdH2.displayName = "MdH2";

const MdH3 = memo(({ children }: { children?: React.ReactNode }) => (
  <h3 className="text-lg sm:text-xl font-bold text-gray-800 dark:text-[#E6E6E6] mt-6 mb-3">
    {children}
  </h3>
));
MdH3.displayName = "MdH3";

const MdH4 = memo(({ children }: { children?: React.ReactNode }) => (
  <h4 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-[#E6E6E6] mt-5 mb-2">
    {children}
  </h4>
));
MdH4.displayName = "MdH4";

const MdCode = memo(
  ({ className, children }: { className?: string; children?: React.ReactNode }) => {
    const text = String(children ?? "").replace(/\n$/, "");
    const isInline = !className && !text.includes("\n");
    if (isInline) {
      return (
        <code className="px-1.5 py-0.5 rounded-md text-[0.85em] font-mono text-zinc-900 dark:text-[#C084FC] bg-zinc-50 dark:bg-white/10 border border-zinc-200/70 dark:border-white/15">
          {text}
        </code>
      );
    }
    const language = className?.replace("language-", "") ?? "";
    return (
      <div className="my-6 rounded-2xl overflow-hidden border border-gray-200 dark:border-white/10 shadow-sm">
        {(language) && (
          <div className="flex items-center justify-between px-4 py-2 bg-gray-50 dark:bg-white/5 border-b border-gray-200 dark:border-white/10">
            <span className="text-[11px] font-mono font-semibold text-zinc-900 dark:text-[#C084FC] uppercase tracking-widest">
              {language}
            </span>
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400/70" />
              <span className="w-2.5 h-2.5 rounded-full bg-green-400/70" />
            </div>
          </div>
        )}
        <pre className="overflow-x-auto p-4 sm:p-5 bg-gray-50 dark:bg-black/30 m-0" dir="ltr">
          <code className={`text-sm font-mono leading-relaxed text-gray-800 dark:text-gray-200 ${className ?? ""}`}>
            {text}
          </code>
        </pre>
      </div>
    );
  }
);
MdCode.displayName = "MdCode";

export const markdownComponents: Components = {
  h1: MdH1,
  h2: MdH2,
  h3: MdH3,
  h4: MdH4,
  h5: MdH4,
  h6: MdH4,
  p: ({ children }) => (
    <p className="my-4 leading-8 text-gray-700 dark:text-[#BDBDBD] text-start">{children}</p>
  ),
  a: ({ href, children }) => {
    const safe = safeHref(href);
    const isExternal = safe.startsWith("http://") || safe.startsWith("https://");
    return (
      <a
        href={safe}
        target={isExternal ? "_blank" : undefined}
        rel={isExternal ? "noopener noreferrer" : undefined}
        className="text-zinc-900 dark:text-[#C084FC] font-medium underline underline-offset-4 decoration-zinc-300 dark:decoration-zinc-500/40 hover:decoration-zinc-600 dark:hover:decoration-[#C084FC] transition-colors"
      >
        {children}
      </a>
    );
  },
  strong: ({ children }) => (
    <strong className="font-bold text-gray-900 dark:text-[#E6E6E6]">{children}</strong>
  ),
  // Saleor's own rich-text uses <b>/<i>/<u>/<s> — style them like their Markdown twins
  b: ({ children }) => (
    <strong className="font-bold text-gray-900 dark:text-[#E6E6E6]">{children}</strong>
  ),
  i: ({ children }) => (
    <em className="italic text-gray-700 dark:text-[#BDBDBD]">{children}</em>
  ),
  u: ({ children }) => (
    <u className="underline underline-offset-4 decoration-zinc-300 dark:decoration-zinc-500/40">{children}</u>
  ),
  s: ({ children }) => (
    <s className="line-through text-gray-500 dark:text-gray-400">{children}</s>
  ),
  del: ({ children }) => (
    <del className="line-through text-gray-500 dark:text-gray-400">{children}</del>
  ),
  em: ({ children }) => (
    <em className="italic text-gray-700 dark:text-[#BDBDBD]">{children}</em>
  ),
  ul: ({ children }) => (
    <ul className="my-4 space-y-2 ps-5 list-disc marker:text-zinc-900 dark:marker:text-[#A855F7] text-gray-700 dark:text-[#BDBDBD]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 space-y-2 ps-5 list-decimal marker:text-zinc-900 dark:marker:text-[#A855F7] marker:font-semibold text-gray-700 dark:text-[#BDBDBD]">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="leading-8 ps-1 text-start">{children}</li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-6 rounded-e-2xl border-s-4 border-zinc-600 dark:border-[#A855F7] bg-zinc-50/70 dark:bg-white/10 px-4 sm:px-5 py-4 text-gray-700 dark:text-[#BDBDBD] [&>p]:my-2">
      {children}
    </blockquote>
  ),
  code: MdCode as Components["code"],
  pre: ({ children }) => <>{children}</>,
  table: ({ children }) => (
    <div className="my-6 overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10 shadow-sm">
      <table className="w-full text-sm text-start border-collapse">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-gray-50 dark:bg-white/5">{children}</thead>
  ),
  th: ({ children }) => (
    <th className="px-4 py-3 font-bold text-gray-900 dark:text-[#E6E6E6] border-b border-gray-200 dark:border-white/10 whitespace-nowrap">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-4 py-3 text-gray-600 dark:text-[#BDBDBD] border-b border-gray-100 dark:border-white/5 align-top">
      {children}
    </td>
  ),
  img: ({ src, alt }) => {
    const safeSrc = safeImgSrc(typeof src === "string" ? src : "");
    if (!safeSrc) return null;
    return (
      <figure className="my-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={safeSrc}
          alt={alt ?? ""}
          loading="lazy"
          className="rounded-2xl shadow-md border border-gray-200 dark:border-white/10 max-w-full h-auto mx-auto"
        />
        {alt && (
          <figcaption className="mt-2 text-center text-xs text-gray-400 dark:text-gray-500">
            {alt}
          </figcaption>
        )}
      </figure>
    );
  },
  hr: () => (
    <div className="my-8 flex items-center gap-3" aria-hidden="true">
      <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
      <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-[#A855F7]" />
      <div className="flex-1 h-px bg-gray-200 dark:bg-white/10" />
    </div>
  ),
  input: (props) => (
    <input {...props} className="accent-zinc-600 w-4 h-4 me-1.5 align-middle" readOnly />
  ),
};

/**
 * Rich product description renderer — full Markdown support (GFM: tables,
 * task lists, strikethrough, autolinks) plus raw HTML and EditorJS JSON.
 * Empty content falls back to the locale-aware `fallback` message.
 */
const ProductDescription: React.FC<{
  content: unknown;
  fallback: string;
}> = memo(({ content, fallback }) => {
  const markdown = useMemo(() => normalizeToMarkdown(content), [content]);
  const remarkPlugins = useMemo(() => [remarkGfm, remarkBreaks], []);
  const rehypePlugins = useMemo(() => [rehypeRaw, rehypeSanitizeSafe], []);

  if (!markdown) {
    return <p className="text-gray-500 dark:text-[#9CA3AF]">{fallback}</p>;
  }
  return (
    <div className="product-description leading-relaxed">
      <ReactMarkdown
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
        components={markdownComponents}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
});
ProductDescription.displayName = "ProductDescription";

const SECTIONS = [
  { id: "description", nameKey: "description", icon: "FileText" },
  { id: "specifications", nameKey: "specs", icon: "List" },
  { id: "shipping", nameKey: "shipping", icon: "Truck" },
  { id: "reviews", nameKey: "reviews", icon: "MessageSquare" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

/**
 * Lazily flags an element as mounted once it scrolls close to the viewport.
 * Used to defer the Reviews API call until the user actually reaches it —
 * nothing is fetched on initial page load.
 */
function useInView<T extends HTMLElement>(rootMargin = "240px 0px") {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin]);

  return { ref, inView };
}

const ProductTabs: React.FC<ProductTabsProps> = ({ product }) => {
  const t = useTranslations("product");
  const [activeId, setActiveId] = useState<SectionId>("description");

  // In-page anchor nav scroll-spy.
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActiveId(e.target.id.replace("prod-", "") as SectionId);
        });
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(`prod-${s.id}`);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  const scrollToSection = (id: SectionId) => {
    document
      .getElementById(`prod-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Reviews are lazy-mounted only once they scroll close — no API request on load.
  const { ref: reviewsRef, inView: reviewsInView } = useInView<HTMLElement>();

  if (!product) {
    return (
      <div className="p-8 text-center text-gray-500 dark:text-[#9CA3AF] text-base">
        Loading...
      </div>
    );
  }

  const descriptionContent = product.fullDescription ?? null;
  const shippingContent = product.shippingInfo ?? null;

  const renderHeader = (s: (typeof SECTIONS)[number], index: number) => (
    <div className="flex items-center gap-3">
      <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-zinc-50 dark:bg-white/10 text-zinc-900 dark:text-[#C084FC] border border-zinc-100 dark:border-white/15 flex-shrink-0">
        <Icon name={s.icon} size={20} />
      </span>
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-mono font-semibold text-zinc-700 dark:text-[#A855F7]">
          0{index + 1}
        </span>
        <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-[#E6E6E6]">
          {t(s.nameKey as any)}
        </h2>
      </div>
      <div className="flex-1" />
    </div>
  );

  return (
    <div className="scroll-smooth">
      {/* In-page anchor nav (desktop only) */}
      <nav
        className="hidden md:flex items-center gap-2 mb-8 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] p-2 sticky top-[129px] z-30 shadow-sm"
        aria-label="Product information navigation"
      >
        {SECTIONS.map((s, i) => (
          <button
            key={s.id}
            onClick={() => scrollToSection(s.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeId === s.id
                ? "bg-zinc-900 dark:bg-[#A855F7] text-white shadow-md shadow-sm"
                : "text-gray-600 dark:text-[#BDBDBD] hover:bg-gray-50 dark:hover:bg-white/5"
            }`}
          >
            <Icon name={s.icon} size={15} />
            <span className="hidden lg:inline">
              {t(s.nameKey as any)}
            </span>
            <span className="lg:hidden">0{i + 1}</span>
          </button>
        ))}
      </nav>

      <div className="space-y-6">
        {SECTIONS.map((s, index) => (
          <section
            key={s.id}
            id={`prod-${s.id}`}
            ref={s.id === "reviews" ? reviewsRef : undefined}
            className="scroll-mt-[150px] rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] p-5 sm:p-7 transition-shadow hover:shadow-lg hover:shadow-gray-900/5 dark:hover:shadow-black/20"
          >
            {renderHeader(s, index)}

            <div className="mt-5">
              {s.id === "description" && (
                <ProductDescription
                  content={descriptionContent}
                  fallback={t("descriptionNotAvailable")}
                />
              )}

              {s.id === "specifications" &&
                (product.specifications &&
                product.specifications.length > 0 ? (
                  <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-white/10">
                    <table className="w-full text-xs sm:text-sm md:text-base">
                      <tbody>
                        {product.specifications.map((spec, i) => (
                          <tr
                            key={i}
                            className={
                              i % 2 === 0
                                ? "bg-gray-50/50 dark:bg-white/5"
                                : "bg-white dark:bg-transparent"
                            }
                          >
                            <td className="px-3 sm:px-5 py-2.5 sm:py-3 font-semibold text-gray-800 dark:text-[#E6E6E6] w-2/5 sm:w-1/3 border-l border-gray-200 dark:border-white/10">
                              {spec.label}
                            </td>
                            <td className="px-3 sm:px-5 py-2.5 sm:py-3 text-gray-600 dark:text-[#BDBDBD]">
                              {spec.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-gray-500 dark:text-[#9CA3AF] text-base">
                    {t("specsEmpty")}
                  </p>
                ))}

              {s.id === "shipping" && (
                <div className="space-y-5">
                  <ProductDescription
                    content={shippingContent}
                    fallback={t("shippingNotAvailable")}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
                    {[
                      {
                        icon: "Truck",
                        title: "Standard Shipping",
                        desc: "3 to 5 business days",
                        price: "Free for orders above $50",
                      },
                      {
                        icon: "Zap",
                        title: "Express Shipping",
                        desc: "1 to 2 business days",
                        price: "Additional cost applies",
                      },
                      {
                        icon: "MapPin",
                        title: "In‑Store Pickup",
                        desc: "Available at store location",
                        price: "Free",
                      },
                    ].map((m) => (
                      <div
                        key={m.title}
                        className="p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#0a0a0a] hover:border-zinc-300 dark:hover:border-white/15 transition-all duration-200"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Icon name={m.icon} size={16} className="text-zinc-900 dark:text-[#C084FC]" />
                          <span className="text-sm font-semibold text-gray-800 dark:text-[#E6E6E6]">
                            {m.title}
                          </span>
                        </div>
                        <p className="text-sm text-gray-500 dark:text-[#9CA3AF]">{m.desc}</p>
                        <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium mt-1">
                          {m.price}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {s.id === "reviews" &&
                (product.slug ? (
                  reviewsInView ? (
                    <Reviews productSlug={product.slug} />
                  ) : (
                    <div className="min-h-[200px] flex flex-col items-center justify-center gap-3 text-gray-400 dark:text-[#6B7280]">
                      <Icon
                        name="MessageSquare"
                        size={28}
                        className="animate-pulse"
                      />
                      <span className="text-sm">{t("reviews")}</span>
                    </div>
                  )
                ) : (
                  <p className="text-gray-500 dark:text-[#9CA3AF] text-base">
                    {t("reviewsUnavailable")}
                  </p>
                ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default ProductTabs;
