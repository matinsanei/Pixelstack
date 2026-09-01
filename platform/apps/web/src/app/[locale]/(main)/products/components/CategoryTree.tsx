"use client";

import React, { useMemo, useState, useCallback } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { categoryHref } from "@/shared/utils/category-url";
import type { FilterItem, ArrayFilterType } from "@/shared/types/filters";

interface CategoryTreeProps {
  title: string;
  isLoading?: boolean;
  items: FilterItem[];
  activeFilters?: FilterItem[];
  onFilterToggle?: (
    filterType: ArrayFilterType,
    item: FilterItem,
    groupKey?: string
  ) => void;
}

interface CategoryNode extends FilterItem {
  children: CategoryNode[];
  hasChildren: boolean;
}

/**
 * Build a nested tree from the flat `parentId`-annotated category list
 * returned by `/api/filters/metadata`.
 */
function buildTree(items: FilterItem[]): CategoryNode[] {
  const map = new Map<string, CategoryNode>();
  for (const it of items) {
    const key = it.categoryId ?? it.id;
    if (!map.has(key)) map.set(key, { ...it, children: [], hasChildren: false });
  }
  const roots: CategoryNode[] = [];
  for (const it of items) {
    const node = map.get(it.categoryId ?? it.id)!;
    const parent = it.parentId != null ? map.get(it.parentId) : undefined;
    if (parent) {
      parent.children.push(node);
      parent.hasChildren = true;
    } else {
      roots.push(node);
    }
  }
  const sortRec = (nodes: CategoryNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

/** Every node that is referenced as a parent (i.e. has children). */
function parentIdsOf(items: FilterItem[]): Set<string> {
  const parents = new Set<string>();
  for (const it of items) {
    if (it.parentId != null) parents.add(it.parentId);
  }
  return parents;
}

const TreeNode: React.FC<{
  node: CategoryNode;
  depth: number;
  activeFilters: FilterItem[];
  expanded: Set<string>;
  onToggleExpand: (id: string) => void;
  onFilterToggle: (
    filterType: ArrayFilterType,
    item: FilterItem,
    groupKey?: string
  ) => void;
}> = ({
  node,
  depth,
  activeFilters,
  expanded,
  onToggleExpand,
  onFilterToggle,
}) => {
  const key = node.categoryId ?? node.id;
  const isActive = activeFilters.some((f) => f.id === node.id);
  const isExpanded = expanded.has(key);
  const locale = useLocale();
  const router = useRouter();
  const isRTL = locale === "fa";

  // Digikala-style: navigate to /category/{id}/{persianSlug} — ID is truth, slug is cosmetic
  // Use Link for prefetch + soft SPA navigation (no hard refresh)
  const href = categoryHref({ id: node.id, name: node.name } as any, locale) || undefined;
  const handleCategoryClick = useCallback(() => {
    if (href) {
      router.push(href, { scroll: false });
      return;
    }
    onFilterToggle("categories", node);
  }, [href, node, onFilterToggle, router]);

  return (
    <div className="w-full" dir={isRTL ? "rtl" : "ltr"}>
      <div
        className="flex items-center gap-1 py-[6px] rounded-xl transition-all duration-150 group"
        style={isRTL ? { paddingRight: 8 + depth * 18, paddingLeft: 10 } : { paddingLeft: 8 + depth * 18, paddingRight: 10 }}
      >
        {node.hasChildren ? (
          <button
            type="button"
            onClick={() => onToggleExpand(key)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse category" : "Expand category"}
            className={`w-6 h-6 flex items-center justify-center rounded-md shrink-0 transition-all cursor-pointer border ${
              isExpanded
                ? "text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-500/20 border-purple-200 dark:border-purple-500/30"
                : "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 border-purple-100 dark:border-purple-500/20 hover:bg-purple-100 dark:hover:bg-purple-500/20"
            }`}
          >
            <Icon
              name="ChevronDown"
              size={14}
              className={`transition-transform duration-200 ${isExpanded ? "rotate-0" : "-rotate-90"}`}
            />
          </button>
        ) : (
          <span className="w-5 shrink-0" aria-hidden="true" />
        )}

        {href ? (
          <Link
            href={href as any}
            scroll={false}
            prefetch
            onClick={(e) => {
              // Keep checkbox state in sync while still doing soft navigation
              e.preventDefault();
              handleCategoryClick();
            }}
            className={`flex flex-1 items-center gap-2 min-w-0 py-[2px] rounded-lg text-start transition-colors ${
              isActive ? "" : "hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <span
              className={`w-[18px] h-[18px] rounded-md border-[1.5px] flex items-center justify-center transition-all duration-150 shrink-0 ${
                isActive
                  ? "bg-purple-600 border-purple-600 dark:bg-purple-500 dark:border-purple-500 shadow-sm shadow-purple-200 dark:shadow-purple-900/30"
                  : "border-gray-400 dark:border-gray-500 group-hover:border-gray-400 dark:group-hover:border-gray-500"
              }`}
            >
              {isActive && <Icon name="Check" size={11} className="text-white" />}
            </span>
            <span
              className={`text-[14px] leading-5 transition-colors duration-150 truncate text-start flex-1 ${
                isActive
                  ? "text-purple-700 dark:text-purple-300 font-semibold"
                  : "text-gray-800 dark:text-gray-200 font-medium group-hover:text-gray-900 dark:group-hover:text-white"
              }`}
            >
              {node.name}
            </span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleCategoryClick}
            className={`flex flex-1 items-center gap-2 min-w-0 py-[2px] rounded-lg text-start transition-colors ${
              isActive ? "" : "hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <span
              className={`w-[18px] h-[18px] rounded-md border-[1.5px] flex items-center justify-center transition-all duration-150 shrink-0 ${
                isActive
                  ? "bg-purple-600 border-purple-600 dark:bg-purple-500 dark:border-purple-500 shadow-sm shadow-purple-200 dark:shadow-purple-900/30"
                  : "border-gray-400 dark:border-gray-500 group-hover:border-gray-400 dark:group-hover:border-gray-500"
              }`}
            >
              {isActive && <Icon name="Check" size={11} className="text-white" />}
            </span>
            <span
              className={`text-[14px] leading-5 transition-colors duration-150 truncate text-start flex-1 ${
                isActive
                  ? "text-purple-700 dark:text-purple-300 font-semibold"
                  : "text-gray-800 dark:text-gray-200 font-medium group-hover:text-gray-900 dark:group-hover:text-white"
              }`}
            >
              {node.name}
            </span>
          </button>
        )}
      </div>

      {node.hasChildren && (
        <div
          className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${
            isExpanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="overflow-hidden min-h-0">
            {node.children.map((child) => (
              <TreeNode
                key={child.categoryId ?? child.id}
                node={child}
                depth={depth + 1}
                activeFilters={activeFilters}
                expanded={expanded}
                onToggleExpand={onToggleExpand}
                onFilterToggle={onFilterToggle}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const CategoryTree: React.FC<CategoryTreeProps> = ({
  title,
  isLoading = false,
  items = [],
  activeFilters = [],
  onFilterToggle,
}) => {
  const roots = useMemo(() => buildTree(items), [items]);

  // Start fully expanded so the whole hierarchy is visible; users can collapse.
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const parents = parentIdsOf(items);
    const s = new Set<string>();
    for (const it of items) {
      if (parents.has(it.categoryId ?? it.id)) {
        s.add(it.categoryId ?? it.id);
      }
    }
    return s;
  });

  const toggleExpand = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const localeOuter = useLocale();
  const isRTLOuter = localeOuter === "fa";
  const sectionClasses = `transition-opacity duration-300 ${
    isLoading ? "opacity-50 pointer-events-none" : "opacity-100"
  }`;

  return (
    <div className={sectionClasses} dir={isRTLOuter ? "rtl" : "ltr"}>
      <div className="flex items-center gap-2 py-2.5">
        <div className="w-6 h-6 rounded-lg bg-purple-50 dark:bg-purple-500/10 flex items-center justify-center">
          <Icon name="Folder" size={13} className="text-purple-500 dark:text-purple-400" />
        </div>
        <h3 className="text-[12px] font-bold uppercase tracking-wider text-gray-700 dark:text-gray-300">
          {title}
        </h3>
        {activeFilters.length > 0 && (
          <span className="text-[10px] font-bold bg-purple-100 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 px-1.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full leading-none">
            {activeFilters.length}
          </span>
        )}
      </div>

      <div className="space-y-0.5 pb-2">
        {roots.map((node) => (
          <TreeNode
            key={node.categoryId ?? node.id}
            node={node}
            depth={0}
            activeFilters={activeFilters}
            expanded={expanded}
            onToggleExpand={toggleExpand}
            onFilterToggle={onFilterToggle ?? (() => {})}
          />
        ))}
      </div>
    </div>
  );
};

export default CategoryTree;
