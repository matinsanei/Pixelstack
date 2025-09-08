"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import Icon from '@/components/AppIcon';

interface Product {
  category: string;
  categorySlug: string;
  name: string;
}

interface BreadcrumbItem {
  name: string;
  path: string | null;
  current?: boolean;
}

interface BreadcrumbNavigationProps {
  product: Product;
}

const BreadcrumbNavigation: React.FC<BreadcrumbNavigationProps> = ({ product }) => {
  const router = useRouter();

  const breadcrumbs: BreadcrumbItem[] = [
    { name: 'خانه', path: '/home-page' },
    { name: 'محصولات', path: '/products' },
    { name: product.category, path: `/products?category=${product.categorySlug}` },
    { name: product.name, path: null, current: true },
  ];

  const handleNavigate = (path: string | null) => {
    if (path) {
      router.push(path);
    }
  };

  return (
    <nav className="flex items-center gap-2 text-sm text-secondary-600 mb-6 overflow-x-auto scrollbar-hide">
      {breadcrumbs.map((breadcrumb, index) => (
        <React.Fragment key={index}>
          {index > 0 && (
            <Icon name="ChevronLeft" size={16} className="text-secondary-400 flex-shrink-0" />
          )}
          {breadcrumb.current ? (
            <span className="text-text-primary font-medium whitespace-nowrap">
              {breadcrumb.name}
            </span>
          ) : (
            <button
              onClick={() => handleNavigate(breadcrumb.path)}
              className="hover:text-primary-700 transition-colors duration-200 whitespace-nowrap"
            >
              {breadcrumb.name}
            </button>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};

export default BreadcrumbNavigation;