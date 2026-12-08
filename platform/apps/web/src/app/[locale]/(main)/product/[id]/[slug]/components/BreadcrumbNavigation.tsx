"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import { categoryHref } from "@/shared/utils/category-url";
import { useLocale } from "next-intl";

function toCategoryGlobalId(raw: string | number): string {
  const s = String(raw);
  if (/^\d+$/.test(s)) {
    if (typeof window !== "undefined" && typeof window.btoa === "function") return window.btoa(`Category:${s}`);
    try { return Buffer.from(`Category:${s}`).toString("base64"); } catch { return s; }
  }
  return s;
}

interface Product {
  category: string;
  categorySlug: string;
  categoryId?: string | number | null;
  name: string;
  /** Full root→leaf category path (if provided) for hierarchical breadcrumbs */
  categoryPath?: Array<{ id?: string | number; name: string; slug: string }>;
}

interface BreadcrumbItem {
  name: string;
  path: string | null;
  current?: boolean;
}

interface BreadcrumbNavigationProps {
  product: Product;
}

const BreadcrumbNavigation: React.FC<BreadcrumbNavigationProps> = ({
  product,
}) => {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("product");

  const buildCatPath = (cat: { id?: string | number; name: string; slug: string }) => {
    const href = cat.id
      ? categoryHref({ id: toCategoryGlobalId(cat.id), name: cat.name } as any, locale)
      : null;
    return href || `/products?categories=${cat.slug}`;
  };

  const breadcrumbs: BreadcrumbItem[] = [
    { name: t("home"), path: "/" },
    { name: t("products"), path: "/products" },
    ...(product.categoryPath && product.categoryPath.length > 0
      ? product.categoryPath.map((p) => ({
          name: p.name,
          path: buildCatPath(p),
        }))
      : product.category
        ? [
            {
              name: product.category,
              path: product.categoryId
                ? categoryHref({ id: toCategoryGlobalId(product.categoryId), name: product.category } as any, locale) || `/products?categories=${product.categorySlug}`
                : `/products?categories=${product.categorySlug}`,
            },
          ]
        : []),
    { name: product.name, path: null, current: true },
  ];

  return (
    <nav
      aria-label={t("breadcrumb")}
      className="flex items-center gap-1.5 text-xs mb-6 overflow-x-auto scrollbar-hide py-1"
    >
      {breadcrumbs.map((crumb, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && (
            <Icon
              name="ChevronLeft"
              size={12}
              className="text-gray-300 flex-shrink-0"
            />
          )}
          {crumb.current ? (
            <span className="text-gray-900 dark:text-[#E6E6E6] font-medium whitespace-nowrap truncate max-w-[200px]">
              {crumb.name}
            </span>
          ) : (
            <button
              onClick={() => crumb.path && router.push(crumb.path)}
              aria-label={crumb.name}
              className={
                idx === 0
                  ? // on mobile the home crumb is a prominent pill with an icon - the way out is always visible
                    "inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-white/15 bg-zinc-50 dark:bg-white/10 px-2.5 py-1 text-zinc-900 dark:text-[#C084FC] font-bold whitespace-nowrap transition-colors active:scale-95 sm:border-0 sm:bg-transparent sm:dark:bg-transparent sm:p-0 sm:font-medium sm:text-gray-400 sm:dark:text-[#9CA3AF]"
                  : "text-gray-400 dark:text-[#9CA3AF] hover:text-gray-600 dark:hover:text-[#E6E6E6] transition-colors whitespace-nowrap"
              }
            >
              {idx === 0 && <Icon name="Home" size={14} className="flex-shrink-0" />}
              {crumb.name}
            </button>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};

export default BreadcrumbNavigation;
