"use client";

import React, { useState, useEffect } from "react";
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

// Real categories from Saleor — Digikala-style ID + Persian slug (enterprise)
// Fetched client-side from /api/filters/metadata (Global ID is truth)
const FALLBACK_CATEGORIES: Category[] = [
  {
    key: "paper",
    label: "ظروف کاغذی",
    icon: "Package",
    groups: [
      {
        title: "ظروف کاغذی",
        items: [
          { label: "لیوان کاغذی", href: "/category/Q2F0ZWdvcnk6NQ==/%D9%84%DB%8C%D9%88%D8%A7%D9%86-%DA%A9%D8%A7%D8%BA%D8%B0%DB%8C" },
          { label: "کاسه کاغذی", href: "/category/Q2F0ZWdvcnk6Ng==/%DA%A9%D8%A7%D8%B3%D9%87-%DA%A9%D8%A7%D8%BA%D8%B0%DB%8C" },
          { label: "ظروف کاغذی", href: "/category/Q2F0ZWdvcnk6NA==/%D8%B8%D8%B1%D9%88%D9%81-%DA%A9%D8%A7%D8%BA%D8%B0%DB%8C" },
        ],
      },
    ],
  },
  {
    key: "disposable",
    label: "ظروف یکبارمصرف",
    icon: "ShoppingBag",
    groups: [
      {
        title: "پویش پلاستیک",
        items: [
          { label: "پویش پلاستیک", href: "/category/Q2F0ZWdvcnk6MTY=/%D9%BE%D9%88%DB%8C%D8%B4-%D9%BE%D9%84%D8%A7%D8%B3%D8%AA%DB%8C%DA%A9" },
          { label: "همه محصولات", href: "/products" },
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

const categories: Category[] = FALLBACK_CATEGORIES;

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
  const [dynamicCategories, setDynamicCategories] = useState<Category[]>(() => cachedCategories || FALLBACK_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState(dynamicCategories[0]?.key || "paper");
  const catObj = dynamicCategories.find((c) => c.key === selectedCategory) || dynamicCategories[0];
  const router = useRouter();

  useEffect(() => {
    if (cachedCategories) return;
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