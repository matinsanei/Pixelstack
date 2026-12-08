"use client";

import React, { useMemo } from "react";
import { useTranslations, useLocale } from 'next-intl';
import Link from "next/link";
import Icon from "@/shared/ui/AppIcon";
import { productHref } from "@/shared/utils/product-url";
import { categoryHref } from "@/shared/utils/category-url";

/**
 * =========================================================
 * Breadcrumb Navigation Component
 * Part of PixelStack Enterprise Commerce Platform
 * Developed and maintained by PixelStack
 * =========================================================
 */

interface BreadcrumbNavigationProps {
  product: {
    name: string;
    slug: string;
    globalId?: string;
    category?: string;
    categorySlug?: string;
    categoryId?: string | number | null;
  };
}

interface BreadcrumbItem {
  label: string;
  path: string;
  icon?: string;
  current?: boolean;
}

const BreadcrumbNavigation: React.FC<BreadcrumbNavigationProps> = ({ product }) => {
  const t = useTranslations('product');
  const locale = useLocale();
  /**
   * Build breadcrumb structure based on product data.
   * This avoids relying on URL parsing and keeps navigation
   * predictable and SEO-friendly.
   */
  const breadcrumbItems = useMemo<BreadcrumbItem[]>(() => {
    const items: BreadcrumbItem[] = [
      {
        label: t('home'),
        path: "/",
        icon: "Home",
      },
    ];

    if (product.category) {
      const catPath = product.categoryId
        ? categoryHref({ id: String(product.categoryId), name: product.category } as any, locale) || `/products?categories=${product.categorySlug}`
        : product.categorySlug
          ? `/products?categories=${product.categorySlug}`
          : null;
      if (catPath) {
        items.push({
          label: product.category,
          path: catPath,
        });
      }
    }

    items.push({
      label: product.name,
      path: productHref(product, locale) || `/${locale}/product/${product.slug}`,
      current: true,
    });

    return items;
  }, [product]);

  return (
    <nav className="py-3" aria-label={t('breadcrumb')}>
      <ol className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
        {breadcrumbItems.map((item, index) => (
          <li key={item.path} className="flex items-center gap-2">
            {index > 0 && (
              <Icon
                name="ChevronLeft"
                size={16}
                className="rotate-180"
              />
            )}

            {item.current ? (
              <span className="flex items-center gap-2 font-medium text-gray-800 dark:text-gray-200">
                {item.icon && <Icon name={item.icon} size={16} />}
                {item.label}
              </span>
            ) : (
              <Link
                href={item.path}
                className="flex items-center gap-2 hover:text-primary-600 transition-colors duration-200"
              >
                {item.icon && <Icon name={item.icon} size={16} />}
                {item.label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
};

export default BreadcrumbNavigation;