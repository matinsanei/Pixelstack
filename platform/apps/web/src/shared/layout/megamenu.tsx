"use client";

import React, { useState, useEffect } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import api from "@/services/api";
import { categoryHref } from "@/shared/utils/category-url";

import Icon from "@/shared/ui/AppIcon";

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

// Categories come only from the CMS/Saleor metadata endpoint at runtime.
// No hardcoded fallback: when the endpoint returns nothing the menu hides
// instead of rendering fake links.
const MOCK_CATEGORIES_EN: Category[] = [
  {
    key: "ai-workspace",
    label: "AI Workspace",
    icon: "Layers",
    groups: [
      {
        title: "Playground & Canvas",
        items: [
          { label: "Multi-Model AI Chat", href: "/ai" },
          { label: "Flagship Model Directory", href: "/ai/models" },
          { label: "UI Component Studio", href: "/ai/studio" },
        ],
      },
      {
        title: "Developer Tools",
        items: [
          { label: "API Keys & Claude Code", href: "/ai/api-keys" },
          { label: "MCP Servers Registry", href: "/ai/mcp" },
          { label: "Wallet & Token Pricing", href: "/ai/billing" },
        ],
      },
    ],
  },
  {
    key: "api-packages",
    label: "API Packages",
    icon: "Package",
    groups: [
      {
        title: "Token & Compute Bundles",
        items: [
          { label: "All AI Packages", href: "/products" },
          { label: "AI API Starter (5M Tokens)", href: "/product/mock-ai-1" },
          { label: "Claude 3.7 + GPT-4o Pro", href: "/product/mock-ai-2" },
          { label: "Dedicated MCP Gateway", href: "/product/mock-ai-5" },
        ],
      },
    ],
  },
  {
    key: "resources",
    label: "Resources",
    icon: "ShoppingBag",
    groups: [
      {
        title: "Guides & Community",
        items: [
          { label: "Engineering Blog", href: "/blog" },
          { label: "AI & API FAQ", href: "/faq" },
          { label: "Social Messages", href: "/messages" },
        ],
      },
    ],
  },
];

const MOCK_CATEGORIES_FA: Category[] = [
  {
    key: "ai-workspace",
    label: "پنل هوش مصنوعی",
    icon: "Layers",
    groups: [
      {
        title: "چت و کنوس کدنویسی",
        items: [
          { label: "چت چندمدله و کنوس", href: "/ai" },
          { label: "دایرکتوری مدل‌ها", href: "/ai/models" },
          { label: "استودیو کامپوننت‌ها", href: "/ai/studio" },
        ],
      },
      {
        title: "ابزارهای توسعه‌دهندگان",
        items: [
          { label: "کلیدهای API و Claude Code", href: "/ai/api-keys" },
          { label: "مدیریت سرورهای MCP", href: "/ai/mcp" },
          { label: "کیف پول و تعرفه توکن", href: "/ai/billing" },
        ],
      },
    ],
  },
  {
    key: "api-packages",
    label: "بسته‌های API",
    icon: "Package",
    groups: [
      {
        title: "پکیج‌های توکن و MCP",
        items: [
          { label: "همه محصولات AI", href: "/products" },
          { label: "پکیج استارتر ۵ میلیون توکن", href: "/product/mock-ai-1" },
          { label: "اشتراک Claude 3.7 + GPT-4o", href: "/product/mock-ai-2" },
          { label: "سرور اختصاصی MCP", href: "/product/mock-ai-5" },
        ],
      },
    ],
  },
  {
    key: "resources",
    label: "منابع و راهنما",
    icon: "ShoppingBag",
    groups: [
      {
        title: "آموزش و پشتیبانی",
        items: [
          { label: "وبلاگ فنی", href: "/blog" },
          { label: "سوالات متداول", href: "/faq" },
          { label: "پیام‌رسان", href: "/messages" },
        ],
      },
    ],
  },
];

let cachedCategories: Category[] | null = null;

function buildGroupsFromApi(cats: Array<{ id: string; name: string; parentId: string | null }>): Category[] {
  const byParent = new Map<string | null, typeof cats>();
  cats.forEach((c) => {
    const key = c.parentId;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key)!.push(c);
  });
  const roots = byParent.get(null) || [];
  return roots.slice(0, 6).map((root, idx) => ({
    key: root.id,
    label: root.name,
    icon: idx === 0 ? "Package" : idx === 1 ? "ShoppingBag" : "Layers",
    groups: [
      {
        title: root.name,
        items: (byParent.get(root.id) || []).slice(0, 8).map((child) => ({
          label: child.name,
          // NOTE: router is from @/i18n/navigation (auto-prefixes locale) —
          // pass locale-less path or it becomes /fa/fa/category/...
          href: categoryHref({ id: child.id, name: child.name } as any) || `/category/${encodeURIComponent(child.id)}/${encodeURIComponent(child.name)}`,
        })),
      },
      // Root itself as first item
      ...((byParent.get(root.id)?.length ? [] : [{
        title: root.name,
        items: [{ label: root.name, href: categoryHref({ id: root.id, name: root.name } as any) || `/products` }],
      } as any])),
    ].filter(Boolean) as any,
  }));
}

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
  const locale = useLocale();
  const isMocked = process.env.NEXT_PUBLIC_MOCKED === "1";
  const mockCats = locale === "en" ? MOCK_CATEGORIES_EN : MOCK_CATEGORIES_FA;
  const [dynamicCategories, setDynamicCategories] = useState<Category[]>(
    () => (isMocked ? mockCats : cachedCategories || []),
  );
  const [selectedCategory, setSelectedCategory] = useState(dynamicCategories[0]?.key || "");
  const catObj = dynamicCategories.find((c) => c.key === selectedCategory) || dynamicCategories[0];
  const router = useRouter();

  useEffect(() => {
    if (isMocked) {
      setDynamicCategories(mockCats);
      setSelectedCategory((prev) => mockCats.find((c) => c.key === prev)?.key || mockCats[0]?.key || "");
      return;
    }
    if (cachedCategories) {
      setDynamicCategories(cachedCategories);
      setSelectedCategory((prev) => cachedCategories!.find((c) => c.key === prev)?.key || cachedCategories![0]?.key || "");
      return;
    }
    api.post("/api/filters/metadata", { currentFilters: {} })
      .then((res) => {
        const cats = res.data?.data?.categories || [];
        if (!cats.length) return;
        const built = buildGroupsFromApi(cats);
        if (built.length) {
          cachedCategories = built;
          setDynamicCategories(built);
          setSelectedCategory((prev) => built.find((c) => c.key === prev)?.key || built[0].key);
        }
      })
      .catch(() => {});
  }, []);

  // No categories from CMS/Saleor yet: hide the menu instead of fake links.
  if (dynamicCategories.length === 0) return null;

  return (
    <div className={`relative z-40 ${className}`}>
      {trigger}
      {open && (
        <div
          key="mega"
          className={`absolute end-0 mt-2 w-[900px] max-w-[95vw] bg-white border border-gray-200 shadow-2xl rounded-2xl flex animate-fade-in-up ${contentClassName}`}
          style={{ minHeight: 360, animationDuration: "200ms" }}
          tabIndex={-1}
        >
          <div className="w-56 bg-gray-50 border-l border-gray-100 rounded-tr-2xl rounded-br-2xl py-4 px-3 flex flex-col gap-1 overflow-y-auto">
            {dynamicCategories.map((cat) => (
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