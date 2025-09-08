// src/app/(main)/product/[productSlug]/components/ProductTabs.tsx

"use client";

import React, { useMemo } from 'react';
import { Disclosure, Transition } from '@headlessui/react';
import Icon from '@/components/AppIcon';
import Reviews from './Reviews';

// --- Type Definitions ---
export interface Specification { // ✅ Export added here
  label: string;
  value: string;
}

export interface ProductTabsProductType {
  slug?: string;
  fullDescription?: string;
  specifications?: Specification[];
  shippingInfo?: string;
}

interface ProductTabsProps {
  product?: ProductTabsProductType;
}

// --- Helper Component for Rendering Tab Content ---
const TabContent: React.FC<{ tabId: string; product: ProductTabsProductType }> = ({ tabId, product }) => {
  switch (tabId) {
    case 'description':
      return (
        <div
          className="prose prose-sm max-w-none"
          dangerouslySetInnerHTML={{
            __html: product.fullDescription || '<p>توضیحات در دسترس نیست.</p>',
          }}
        />
      );
    case 'specifications':
      if (!product.specifications || product.specifications.length === 0) {
        return <p>مشخصاتی برای این محصول ثبت نشده است.</p>;
      }
      return (
        <ul className="space-y-2 list-disc list-inside">
          {product.specifications.map((spec, index) => (
            <li key={index}>
              <span className="font-semibold">{spec.label}:</span> {spec.value}
            </li>
          ))}
        </ul>
      );
    case 'reviews':
      if (product.slug) {
        return <Reviews productSlug={product.slug} />;
      }
      return <p>امکان ثبت نظر برای این محصول وجود ندارد.</p>;
    case 'shipping':
      return (
        <div
          className="prose prose-sm max-w-none"
          dangerouslySetInnerHTML={{
            __html: product.shippingInfo || '<p>اطلاعات ارسال در دسترس نیست.</p>',
          }}
        />
      );
    default:
      return null;
  }
};

// --- Main ProductTabs Component ---
const ProductTabs: React.FC<ProductTabsProps> = ({ product }) => {
  const tabs = useMemo(() => [
    { id: 'description', name: 'توضیحات کامل', icon: 'Info' as const },
    { id: 'specifications', name: 'مشخصات فنی', icon: 'FileText' as const },
    { id: 'reviews', name: 'نظرات مشتریان', icon: 'MessageSquare' as const },
    { id: 'shipping', name: 'اطلاعات ارسال', icon: 'Truck' as const },
  ], []);

  if (!product) {
    return <div className="p-4 text-center">در حال بارگذاری اطلاعات...</div>;
  }

  return (
    <div className="w-full space-y-3">
      {tabs.map((tab) => (
        <Disclosure as="div" key={tab.id} defaultOpen={tab.id === 'description'}>
          {({ open }) => (
            <div className="rounded-lg border border-gray-200 bg-white dark:bg-gray-800">
              <Disclosure.Button className="flex w-full justify-between items-center px-4 py-3 text-left text-sm font-medium text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700 focus:outline-none focus-visible:ring focus-visible:ring-primary-500/75">
                <div className="flex items-center gap-2">
                  <Icon name={tab.icon} size={16} className="text-primary-600" />
                  <span>{tab.name}</span>
                </div>
                <Icon
                  name="ChevronDown"
                  className={`${open ? 'rotate-180' : ''} h-5 w-5 text-gray-500 transition-transform`}
                />
              </Disclosure.Button>
              <Transition
                enter="transition duration-100 ease-out"
                enterFrom="transform scale-95 opacity-0"
                enterTo="transform scale-100 opacity-100"
                leave="transition duration-75 ease-out"
                leaveFrom="transform scale-100 opacity-100"
                leaveTo="transform scale-95 opacity-0"
              >
                <Disclosure.Panel className="px-4 pt-2 pb-4 text-sm text-gray-600 dark:text-gray-300 border-t border-gray-200 dark:border-gray-700">
                  <TabContent tabId={tab.id} product={product} />
                </Disclosure.Panel>
              </Transition>
            </div>
          )}
        </Disclosure>
      ))}
    </div>
  );
};

export default ProductTabs;