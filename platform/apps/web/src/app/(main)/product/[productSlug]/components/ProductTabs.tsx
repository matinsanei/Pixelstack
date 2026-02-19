"use client";

import React, { useState } from 'react';
import Icon from '@/components/AppIcon';
import Reviews from './Reviews';

export interface Specification {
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

const tabs = [
  { id: 'description', name: 'توضیحات', icon: 'FileText' },
  { id: 'specifications', name: 'مشخصات فنی', icon: 'List' },
  { id: 'reviews', name: 'نظرات', icon: 'MessageSquare' },
  { id: 'shipping', name: 'ارسال', icon: 'Truck' },
] as const;

const TabContent: React.FC<{ tabId: string; product: ProductTabsProductType }> = ({ tabId, product }) => {
  switch (tabId) {
    case 'description':
      return (
        <div
          className="prose prose-sm prose-gray max-w-none leading-relaxed"
          dangerouslySetInnerHTML={{
            __html: product.fullDescription || '<p class="text-gray-400">توضیحات در دسترس نیست.</p>',
          }}
        />
      );
    case 'specifications':
      if (!product.specifications || product.specifications.length === 0) {
        return <p className="text-gray-400 text-sm">مشخصاتی برای این محصول ثبت نشده است.</p>;
      }
      return (
        <div className="overflow-hidden rounded-xl border border-gray-100">
          <table className="w-full text-sm">
            <tbody>
              {product.specifications.map((spec, i) => (
                <tr
                  key={i}
                  className={i % 2 === 0 ? 'bg-gray-50/50' : 'bg-white'}
                >
                  <td className="px-4 py-3 font-medium text-gray-700 w-1/3 border-l border-gray-100">
                    {spec.label}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{spec.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'reviews':
      return product.slug ? (
        <Reviews productSlug={product.slug} />
      ) : (
        <p className="text-gray-400 text-sm">امکان ثبت نظر برای این محصول وجود ندارد.</p>
      );
    case 'shipping':
      return (
        <div className="space-y-4">
          <div
            className="prose prose-sm prose-gray max-w-none"
            dangerouslySetInnerHTML={{
              __html:
                product.shippingInfo ||
                '<p class="text-gray-400">اطلاعات ارسال در دسترس نیست.</p>',
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
            {[
              { icon: 'Truck', title: 'ارسال عادی', desc: '۳ تا ۵ روز کاری', price: 'رایگان بالای ۵۰۰ هزار تومان' },
              { icon: 'Zap', title: 'ارسال اکسپرس', desc: '۱ تا ۲ روز کاری', price: 'با هزینه اضافی' },
              { icon: 'MapPin', title: 'تحویل حضوری', desc: 'در محل فروشگاه', price: 'رایگان' },
            ].map((m) => (
              <div key={m.title} className="p-3 rounded-xl border border-gray-100 bg-gray-50/50">
                <div className="flex items-center gap-2 mb-2">
                  <Icon name={m.icon} size={14} className="text-gray-500" />
                  <span className="text-sm font-medium text-gray-800">{m.title}</span>
                </div>
                <p className="text-xs text-gray-500">{m.desc}</p>
                <p className="text-xs text-emerald-600 font-medium mt-1">{m.price}</p>
              </div>
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
};

const ProductTabs: React.FC<ProductTabsProps> = ({ product }) => {
  const [activeTab, setActiveTab] = useState<string>('description');

  if (!product) {
    return (
      <div className="p-8 text-center text-gray-400 text-sm">در حال بارگذاری...</div>
    );
  }

  return (
    <div className="w-full">
      {/* Tab Header */}
      <div className="border-b border-gray-100">
        <div className="flex gap-0 overflow-x-auto scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium whitespace-nowrap border-b-2 transition-all ${
                activeTab === tab.id
                  ? 'border-gray-900 text-gray-900'
                  : 'border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200'
              }`}
            >
              <Icon name={tab.icon} size={15} />
              <span>{tab.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="py-6 min-h-[200px]">
        <TabContent tabId={activeTab} product={product} />
      </div>
    </div>
  );
};

export default ProductTabs;
