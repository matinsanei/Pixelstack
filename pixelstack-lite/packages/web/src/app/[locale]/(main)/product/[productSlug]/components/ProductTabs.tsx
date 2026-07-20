"use client";

import React, { useState } from "react";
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
const renderEditorJSContent = (raw: any): string => {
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
      return '<p class="text-gray-500 dark:text-[#9CA3AF]">Description is not available.</p>';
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
    return '<p class="text-gray-500 dark:text-[#9CA3AF]">Description format is invalid.</p>';
  }
};

const tabs = [
  { id: "reviews", nameKey: "reviews", icon: "MessageSquare" },
  { id: "description", nameKey: "description", icon: "FileText" },
  { id: "specifications", nameKey: "specs", icon: "List" },
  { id: "shipping", nameKey: "shipping", icon: "Truck" },
] as const;

const TabContent: React.FC<{ tabId: string; product: ProductTabsProductType }> = ({
  tabId,
  product,
}) => {
  switch (tabId) {
    case "description": {
      const html = product.fullDescription
        ? renderEditorJSContent(product.fullDescription)
        : '<p class="text-gray-500 dark:text-[#9CA3AF]">Description is not available.</p>';

      return (
        <div
          className="prose prose-base max-w-none dark:prose-invert leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    case "specifications":
      if (!product.specifications || product.specifications.length === 0) {
        return (
          <p className="text-gray-500 dark:text-[#9CA3AF] text-base">
            No specifications have been registered for this product.
          </p>
        );
      }

      return (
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
      );

    case "reviews":
      return product.slug ? (
        <Reviews productSlug={product.slug} />
      ) : (
        <p className="text-gray-500 dark:text-[#9CA3AF] text-base">
          Reviews cannot be submitted for this product.
        </p>
      );

    case "shipping":
      return (
        <div className="space-y-5">
          <div
            className="prose prose-base dark:prose-invert max-w-none"
            dangerouslySetInnerHTML={{
              __html:
                product.shippingInfo ||
                '<p class="text-gray-500 dark:text-[#9CA3AF]">Shipping information is not available.</p>',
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
      );

    default:
      return null;
  }
};

const ProductTabs: React.FC<ProductTabsProps> = ({ product }) => {
  const t = useTranslations("product");
  const [activeTab, setActiveTab] = useState<string>("reviews");

  if (!product) {
    return (
      <div className="p-8 text-center text-gray-500 dark:text-[#9CA3AF] text-base">
        Loading...
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* Tab Header */}
      <div className="border-b border-gray-200 dark:border-white/10">
        <div className="flex gap-0.5 sm:gap-1 overflow-x-auto scrollbar-hide">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-3 sm:py-4 text-xs sm:text-base font-medium whitespace-nowrap border-b-2 transition-all duration-200 ${
                activeTab === tab.id
                  ? "border-purple-600 dark:border-[#C084FC] text-purple-700 dark:text-[#C084FC]"
                  : "border-transparent text-gray-500 dark:text-[#9CA3AF] hover:text-gray-700 dark:hover:text-[#BDBDBD] hover:border-gray-300 dark:hover:border-white/20"
              }`}
            >
              <Icon name={tab.icon} size={14} className="hidden sm:block transition-colors" />
              <span>{t(tab.nameKey as any)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="py-8 min-h-[240px]">
        <TabContent tabId={activeTab} product={product} />
      </div>
    </div>
  );
};

export default ProductTabs;