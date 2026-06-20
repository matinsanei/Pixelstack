"use client";

import React from "react";
import type { LucideIcon } from "lucide-react";

// ---------------------------------------------------------------------------
//  Lazy Icon Registry — Tier 2 (page content icons)
//
//  Only icons NOT in the critical set go through this path.
//  Each icon is dynamically imported on demand.
// ---------------------------------------------------------------------------

function toPascalCase(name: string): string {
  return (
    name.charAt(0).toUpperCase() +
    name.slice(1).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
  );
}

const ALIASES: Record<string, string> = {
  Close: "X",
  TruckFast: "Truck",
  Share2: "Share",
};

// Whitelist of icons available via lazy loading
const LAZY_ICONS = new Set([
  "AlertCircle",
  "AlertOctagon",
  "AlertTriangle",
  "Archive",
  "ArrowDown",
  "ArrowDownToLine",
  "ArrowLeftCircle",
  "ArrowRightCircle",
  "ArrowUp",
  "ArrowUpFromLine",
  "Armchair",
  "Award",
  "BadgeCheck",
  "Banknote",
  "Book",
  "Bookmark",
  "Briefcase",
  "Cable",
  "Calendar",
  "Check",
  "CheckCircle",
  "ChevronLeft",
  "ChevronRight",
  "ChevronsLeft",
  "ChevronsRight",
  "Clock",
  "Clock3",
  "CreditCard",
  "Crown",
  "Cpu",
  "Database",
  "Edit",
  "Expand",
  "Eye",
  "EyeOff",
  "FileText",
  "Filter",
  "Flame",
  "Folder",
  "Gamepad2",
  "Gift",
  "Globe",
  "Grid",
  "Grid3X3",
  "Hash",
  "Headphones",
  "HelpCircle",
  "HelpCircleIcon",
  "History",
  "Inbox",
  "Info",
  "Laptop",
  "Leaf",
  "Lightbulb",
  "Linkedin",
  "List",
  "Loader2",
  "LoaderCircle",
  "Lock",
  "LogOut",
  "LogIn",
  "MapPin",
  "Maximize2",
  "Menu",
  "MessageCircle",
  "MessageSquare",
  "Minus",
  "Monitor",
  "Mouse",
  "Keyboard",
  "Moon",
  "Percent",
  "Phone",
  "Play",
  "Plus",
  "Receipt",
  "Recycle",
  "RefreshCw",
  "Rocket",
  "RotateCcW",
  "Search",
  "SearchX",
  "Send",
  "Settings",
  "Share",
  "Shield",
  "ShieldCheck",
  "ShoppingBag",
  "ShoppingBasket",
  "Sliders",
  "Sparkles",
  "StarHalf",
  "Table",
  "Tag",
  "Target",
  "Ticket",
  "ThumbsUp",
  "TrendingDown",
  "TrendingUp",
  "Truck",
  "Trash",
  "Trash2",
  "Twitter",
  "Video",
  "Wallet",
  "WifiOff",
  "X",
  "XCircle",
  "Zap",
  "ZoomIn",
  "ZoomOut",
  "Close",
  "TruckFast",
  "Share2",
]);

const lazyCache = new Map<string, React.LazyExoticComponent<LucideIcon>>();

export function getLazyIcon(
  name: string
): React.LazyExoticComponent<LucideIcon> | null {
  const resolved = ALIASES[name] || name;
  const pascal = toPascalCase(resolved);

  const cached = lazyCache.get(pascal);
  if (cached) return cached;

  if (!LAZY_ICONS.has(pascal) && !LAZY_ICONS.has(name)) return null;

  const key = LAZY_ICONS.has(pascal) ? pascal : name;

  const LazyIcon = React.lazy(async () => {
    const mod = (await import("lucide-react")) as Record<string, unknown>;
    const Icon = mod[key] as LucideIcon | undefined;
    if (!Icon) {
      console.warn(`[icon-library] "${key}" not exported by lucide-react`);
      return { default: (mod.HelpCircle || (() => null)) as LucideIcon };
    }
    return { default: Icon };
  });

  lazyCache.set(pascal, LazyIcon);
  return LazyIcon;
}

/**
 * @deprecated Use getLazyIcon() or the static CRITICAL_MAP in AppIcon.
 */
export function getIcon(_name: string): LucideIcon | null {
  return null;
}

export { type LucideIcon };
