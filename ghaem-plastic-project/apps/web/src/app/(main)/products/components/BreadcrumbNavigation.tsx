"use client";

import React, { useMemo } from 'react';
import Link from 'next/link'; // ✅ استفاده از Link برای ناوبری بهینه
import Icon from '@/components/AppIcon'; // مسیر ایمپورت اصلاح شد

// ۱. تعریف پراپ‌ها برای دریافت داده به صورت مستقیم
interface BreadcrumbNavigationProps {
  product: {
    name: string;
    slug: string;
    category?: string;
    categorySlug?: string;
  };
}

// تعریف نوع آیتم‌های بردکرامب برای خوانایی بهتر
interface BreadcrumbItem {
  label: string;
  path: string;
  icon?: string; // برای سازگاری با کامپوننت Icon شما
  current?: boolean;
}

const BreadcrumbNavigation: React.FC<BreadcrumbNavigationProps> = ({ product }) => {

  // ۲. منطق ساخت بردکرامب بر اساس پراپ‌ها، نه URL
  const breadcrumbItems = useMemo<BreadcrumbItem[]>(() => {
    const items: BreadcrumbItem[] = [{ label: 'خانه', path: '/', icon: 'Home' }];

    if (product.category && product.categorySlug) {
      items.push({
        label: product.category,
        path: `/categories/${product.categorySlug}`, // مسیر فرضی برای دسته‌بندی‌ها
      });
    }

    items.push({
      label: product.name,
      path: `/product/${product.slug}`,
      current: true,
    });

    return items;
  }, [product]);

  return (
    <nav className="py-3" aria-label="Breadcrumb">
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
              // ۳. استفاده از کامپوننت Link برای بهترین عملکرد و SEO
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