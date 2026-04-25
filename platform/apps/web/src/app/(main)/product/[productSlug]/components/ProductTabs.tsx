"use client";

import React, { useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import Reviews from "./Reviews";

export interface Specification {
  label: string;
  value: string;
}

export interface ProductTabsProductType {
  slug?: string;
  fullDescription?: string | object; // may be JSON string or object
  specifications?: Specification[];
  shippingInfo?: string;
}

interface ProductTabsProps {
  product?: ProductTabsProductType;
}

// Helper: Convert EditorJS JSON blocks to HTML
const renderEditorJSContent = (raw: any): string => {
  try {
    const data =
      typeof raw === "string" ? JSON.parse(raw) : raw;

    if (!data?.blocks || !Array.isArray(data.blocks)) {
      return '<p class="text-gray-400">Description is not available.</p>';
    }

    const html = data.blocks
      .map((block: any) => {
        switch (block.type) {
          case "paragraph":
            return `<p>${block.data.text}</p>`;
          case "header":
            return `<h${block.data.level || 2}>${block.data.text}</h${block.data.level || 2}>`;
          case "list":
            const tag = block.data.style === "ordered" ? "ol" : "ul";
            const items = block.data.items
              .map((item: string) => `<li>${item}</li>`)
              .join("");
            return `<${tag}>${items}</${tag}>`;
          case "quote":
            return `<blockquote>${block.data.text}</blockquote>`;
          case "image":
            return `<img src="${block.data.file?.url}" alt="${block.data.caption || ""}" class="rounded-md my-2"/>`;
          default:
            return "";
        }
      })
      .join("");
    return html;
  } catch (err) {
    console.error("Failed to parse EditorJS JSON:", err);
    return '<p class="text-gray-400">Description format is invalid.</p>';
  }
};

// Tabs configuration
const tabs = [
  { id: "description", name: "Description", icon: "FileText" },
  { id: "specifications", name: "Specifications", icon: "List" },
  { id: "reviews", name: "Reviews", icon: "MessageSquare" },
  { id: "shipping", name: "Shipping", icon: "Truck" },
] as const;

const TabContent: React.FC<{ tabId: string; product: ProductTabsProductType }> = ({
  tabId,
  product,
}) => {
  switch (tabId) {
    case "description": {
      const html = product.fullDescription
        ? renderEditorJSContent(product.fullDescription)
        : '<p class="text-gray-400">Description is not available.</p>';

      return (
        <div
          className="prose prose-sm prose-gray max-w-none leading-relaxed"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    case "specifications":
      if (!product.specifications || product.specifications.length === 0) {
        return (
          <p className="text-gray-400 text-sm">
            No specifications have been registered for this product.
          </p>
        );
      }

      return (
        <div className="overflow-hidden rounded-xl border border-gray-100">
          <table className="w-full text-sm">
            <tbody>
              {product.specifications.map((spec, i) => (
                <tr key={i} className={i % 2 === 0 ? "bg-gray-50/50" : "bg-white"}>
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

    case "reviews":
      return product.slug ? (
        <Reviews productSlug={product.slug} />
      ) : (
        <p className="text-gray-400 text-sm">
          Reviews cannot be submitted for this product.
        </p>
      );

    case "shipping":
      return (
        <div className="space-y-4">
          <div
            className="prose prose-sm prose-gray max-w-none"
            dangerouslySetInnerHTML={{
              __html:
                product.shippingInfo ||
                '<p class="text-gray-400">Shipping information is not available.</p>',
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
            {[
              {
                icon: "Truck",
                title: "Standard Shipping",
                desc: "3 to 5 business days",
                price: "Free for orders above 500,000 Toman",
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
                className="p-3 rounded-xl border border-gray-100 bg-gray-50/50"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Icon name={m.icon} size={14} className="text-gray-500" />
                  <span className="text-sm font-medium text-gray-800">
                    {m.title}
                  </span>
                </div>
                <p className="text-xs text-gray-500">{m.desc}</p>
                <p className="text-xs text-emerald-600 font-medium mt-1">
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
  const [activeTab, setActiveTab] = useState<string>("description");

  if (!product) {
    return (
      <div className="p-8 text-center text-gray-400 text-sm">Loading...</div>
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
                  ? "border-gray-900 text-gray-900"
                  : "border-transparent text-gray-400 hover:text-gray-600 hover:border-gray-200"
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
