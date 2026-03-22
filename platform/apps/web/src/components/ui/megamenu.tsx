"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

import Icon from "@/components/AppIcon";

/**
 * PixelStack Enterprise UI Component
 * MegaMenu Navigation
 */

interface MenuItem {
  label: string;
  href: string;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
  color?: string;
}

interface Category {
  key: string;
  label: string;
  icon: string;
  groups: MenuGroup[];
}

const categories: Category[] = [
  {
    key: "mobile",
    label: "Mobile Phones",
    icon: "Smartphone",
    groups: [
      {
        title: "Browse Phones",
        items: [
          { label: "All Mobile Phones", href: "/products?category=mobile" },
          { label: "Mobile Brands", href: "/products?category=mobile-brands" },
        ],
      },
      {
        title: "Shop by Price",
        color: "text-red-500",
        items: [
          { label: "Budget Phones", href: "/products?filter=cheap" },
          { label: "Installment Phones", href: "/products?filter=installment" },
          { label: "Up to 2M Toman", href: "/products?filter=price-2m" },
          { label: "Up to 5M Toman", href: "/products?filter=price-5m" },
          { label: "Up to 7M Toman", href: "/products?filter=price-7m" },
        ],
      },
      {
        title: "Performance Categories",
        items: [
          { label: "Gaming Phones", href: "/products?category=gaming" },
          { label: "Tablets", href: "/products?category=tablet" },
        ],
      },
      {
        title: "Mobile Accessories",
        items: [
          { label: "Phone Chargers", href: "/products?category=charger" },
          { label: "Wireless Chargers", href: "/products?category=wireless-charger" },
          { label: "Phone Cases & Covers", href: "/products?category=case" },
          { label: "Screen Protectors", href: "/products?category=screen-protector" },
        ],
      },
      {
        title: "Trending Devices",
        items: [
          { label: "Samsung Galaxy S25", href: "/product/samsung-s25" },
          { label: "iPhone 16", href: "/product/iphone-16" },
        ],
      },
    ],
  },
  {
    key: "laptop",
    label: "Laptops",
    icon: "Laptop",
    groups: [
      {
        title: "Laptop Categories",
        items: [
          { label: "Student Laptops", href: "/products?category=student-laptop" },
          { label: "Gaming Laptops", href: "/products?category=gaming-laptop" },
        ],
      },
    ],
  },
  {
    key: "digital",
    label: "Digital Devices",
    icon: "Monitor",
    groups: [
      {
        title: "Smart Watches",
        items: [
          { label: "Apple Watch", href: "/products?category=apple-watch" },
          { label: "Samsung Smart Watch", href: "/products?category=samsung-watch" },
        ],
      },
    ],
  },
  {
    key: "home",
    label: "Home & Kitchen",
    icon: "Home",
    groups: [
      {
        title: "Plastic Containers",
        items: [
          { label: "Freezer Containers", href: "/products?category=freezer-container" },
          { label: "Shopping Baskets", href: "/products?category=shopping-basket" },
        ],
      },
    ],
  },
];

interface MegaMenuProps {
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  triggerClassName?: string;
  contentClassName?: string;
}

const MegaMenu: React.FC<MegaMenuProps> = ({
  className = "",
  open = false,
  trigger,
  contentClassName = "",
}) => {
  const [selectedCategory, setSelectedCategory] = useState(categories[0].key);
  const catObj = categories.find((c) => c.key === selectedCategory);
  const router = useRouter();

  return (
    <div className={`relative z-40 ${className}`}>
      {trigger}
      {open && (
        <div
          key="mega"
          className={`absolute right-0 mt-2 w-[900px] max-w-[95vw] bg-white border border-gray-200 shadow-2xl rounded-2xl flex opacity-0 animate-fade-in-up ${contentClassName}`}
          style={{ minHeight: 360, animationDuration: "200ms" }}
          tabIndex={-1}
        >
          <div className="w-56 bg-gray-50 border-l border-gray-100 rounded-tr-2xl rounded-br-2xl py-4 px-3 flex flex-col gap-1 overflow-y-auto">
            {categories.map((cat) => (
              <button
                key={cat.key}
                onMouseEnter={() => setSelectedCategory(cat.key)}
                onFocus={() => setSelectedCategory(cat.key)}
                className={`flex items-center gap-2 w-full text-right rounded-lg px-3 py-2 font-bold transition ${
                  cat.key === selectedCategory
                    ? "bg-white text-red-500 shadow"
                    : "text-gray-700 hover:bg-white hover:text-red-500"
                }`}
                style={{ outline: "none" }}
                tabIndex={0}
              >
                <Icon name={cat.icon} size={20} />
                <span>{cat.label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 flex flex-row flex-wrap gap-0 py-5 px-6 overflow-x-auto">
            {catObj?.groups.map((group, i) => (
              <div key={i} className="min-w-[170px] max-w-[210px] px-2 mb-2">
                <div className="flex items-center gap-1 mb-2">
                  <span className={`font-bold text-base ${group.color || "text-gray-900"}`}>
                    {group.title}
                  </span>
                  <span className="text-red-400 font-bold text-xl ltr:ml-2 rtl:mr-2">|</span>
                </div>

                <ul className="space-y-1">
                  {group.items.map((item) => (
                    <li key={item.label}>
                      <button
                        onClick={() => router.push(item.href)}
                        className="block text-sm text-gray-700 hover:text-red-500 transition font-medium w-full text-right"
                      >
                        {item.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MegaMenu;