"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

interface Product {
  category: string;
  categorySlug: string;
  name: string;
  /** Full root→leaf category path (if provided) for hierarchical breadcrumbs */
  categoryPath?: Array<{ name: string; slug: string }>;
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
  const t = useTranslations("product");

  const breadcrumbs: BreadcrumbItem[] = [
    { name: t("home"), path: "/home-page" },
    { name: t("products"), path: "/products" },
    ...(product.categoryPath && product.categoryPath.length > 0
      ? product.categoryPath.map((p) => ({
          name: p.name,
          path: `/products?category=${p.slug}`,
        }))
      : [
          {
            name: product.category,
            path: `/products?category=${product.categorySlug}`,
          },
        ]),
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
              className="text-gray-400 dark:text-[#9CA3AF] hover:text-gray-600 dark:hover:text-[#E6E6E6] transition-colors whitespace-nowrap"
            >
              {crumb.name}
            </button>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};

export default BreadcrumbNavigation;
