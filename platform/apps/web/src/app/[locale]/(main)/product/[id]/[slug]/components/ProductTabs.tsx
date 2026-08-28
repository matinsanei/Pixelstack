"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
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

// Helper: Convert EditorJS JSON blocks to HTML (improved styling)
// notAvailableText / invalidText are passed from caller so they are locale-aware (fa/en)
const renderEditorJSContent = (raw: any, notAvailableText: string, invalidText: string): string => {
  try {
    if (typeof raw === "string") {
      const trimmed = raw.trim();
      if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
          raw = JSON.parse(trimmed);
        } catch {
          return `<p class="text-gray-700 dark:text-[#BDBDBD] leading-relaxed">${trimmed}</p>`;
        }
      } else {
        return `<p class="text-gray-700 dark:text-[#BDBDBD] leading-relaxed">${trimmed}</p>`;
      }
    }

    if (!raw?.blocks || !Array.isArray(raw.blocks)) {
      return `<p class="text-gray-500 dark:text-[#9CA3AF]">${notAvailableText}</p>`;
    }

    const html = raw.blocks
      .map((block: any) => {
        switch (block.type) {
          case "paragraph":
            return `<p class="text-gray-700 dark:text-[#BDBDBD] leading-relaxed">${block.data.text}</p>`;
          case "header":
            const level = block.data.level || 2;
            const headerClass = level === 1
              ? "text-2xl font-bold text-gray-900 dark:text-[#E6E6E6] mt-6 mb-4"
              : "text-xl font-semibold text-gray-800 dark:text-[#E6E6E6] mt-5 mb-3";
            return `<h${level} class="${headerClass}">${block.data.text}</h${level}>`;
          case "list":
            const tag = block.data.style === "ordered" ? "ol" : "ul";
            const listClass = tag === "ul"
              ? "list-disc pl-5 space-y-1 text-gray-700 dark:text-[#BDBDBD]"
              : "list-decimal pl-5 space-y-1 text-gray-700 dark:text-[#BDBDBD]";
            const items = block.data.items
              .map((item: string) => `<li class="leading-relaxed">${item}</li>`)
              .join("");
            return `<${tag} class="${listClass}">${items}</${tag}>`;
          case "quote":
            return `<blockquote class="border-l-4 border-purple-500 dark:border-[#A855F7] pl-4 italic text-gray-600 dark:text-[#BDBDBD] my-4">${block.data.text}</blockquote>`;
          case "image":
            return `<img src="${block.data.file?.url}" alt="${block.data.caption || ""}" class="rounded-lg my-4 shadow-md" />`;
          default:
            return "";
        }
      })
      .join("");
    return html;
  } catch {
    return `<p class="text-gray-500 dark:text-[#9CA3AF]">${invalidText}</p>`;
  }
};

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

  const descriptionHtml = product.fullDescription
    ? renderEditorJSContent(product.fullDescription, t("descriptionNotAvailable"), t("descriptionInvalid"))
    : `<p class="text-gray-500 dark:text-[#9CA3AF]">${t("descriptionNotAvailable")}</p>`;

  const renderHeader = (s: (typeof SECTIONS)[number], index: number) => (
    <div className="flex items-center gap-3">
      <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-[#C084FC] border border-purple-100 dark:border-purple-500/20 flex-shrink-0">
        <Icon name={s.icon} size={20} />
      </span>
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-mono font-semibold text-purple-500 dark:text-[#A855F7]">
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
        className="hidden md:flex items-center gap-2 mb-8 rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] p-2 sticky top-[129px] z-30 shadow-sm"
        aria-label="Product information navigation"
      >
        {SECTIONS.map((s, i) => (
          <button
            key={s.id}
            onClick={() => scrollToSection(s.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              activeId === s.id
                ? "bg-purple-600 dark:bg-[#A855F7] text-white shadow-md shadow-purple-700/25"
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
            className="scroll-mt-[150px] rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] p-5 sm:p-7 transition-shadow hover:shadow-lg hover:shadow-gray-900/5 dark:hover:shadow-black/20"
          >
            {renderHeader(s, index)}

            <div className="mt-5">
              {s.id === "description" && (
                <div
                  className="prose prose-base max-w-none dark:prose-invert leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: descriptionHtml }}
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
                  <div
                    className="prose prose-base dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{
                      __html:
                        product.shippingInfo ||
                        `<p class="text-gray-500 dark:text-[#9CA3AF]">${t("shippingNotAvailable")}</p>`,
                    }}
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
                        className="p-4 rounded-xl border border-gray-200 dark:border-white/10 bg-white dark:bg-[#141419] hover:border-purple-300 dark:hover:border-purple-500/30 transition-all duration-200"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Icon name={m.icon} size={16} className="text-purple-600 dark:text-[#C084FC]" />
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