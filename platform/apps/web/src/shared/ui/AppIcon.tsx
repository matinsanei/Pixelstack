"use client";

import React, { Suspense } from "react";
import {
  // ── Tier 1: Layout-critical icons (above the fold) ──────────────────
  // These render instantly — zero LCP penalty.
  // Tree-shaken by the bundler: only the symbols actually used are included.
  Search,
  SearchX,
  LoaderCircle,
  ArrowRight,
  ArrowLeft,
  User,
  ChevronDown,
  ShoppingCart,
  Heart,
  Mail,
  Package,
  Star,
  Sun,
  Folder,
  Zap,
  Loader2,
  Check,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Trash2,
  Plus,
  Minus,
  Shield,
  ChevronLeft,
  ChevronRight,
  X,
  Truck,
  Home,
} from "lucide-react";
import { getLazyIcon, type LucideIcon } from "@/icon-library";

// ── Static map: icon name → component (sync, instant) ───────────────
const CRITICAL: Record<string, LucideIcon> = {
  Search,
  SearchX,
  LoaderCircle,
  ArrowRight,
  ArrowLeft,
  User,
  ChevronDown,
  ShoppingCart,
  Heart,
  Mail,
  Package,
  Star,
  Sun,
  Folder,
  Zap,
  Loader2,
  Check,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Trash2,
  Plus,
  Minus,
  Shield,
  ChevronLeft,
  ChevronRight,
  Home,
};

// ── Aliases resolved for the static map ─────────────────────────────
const STATIC_ALIASES: Record<string, LucideIcon> = {
  Close: X,
  TruckFast: Truck,
};

interface AppIconProps {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
}

function toPascalCase(name: string): string {
  return (
    name.charAt(0).toUpperCase() +
    name.slice(1).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
  );
}

const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 24,
  color = "currentColor",
  strokeWidth = 2,
  className = "",
}) => {
  const pascal = toPascalCase(name);

  // ── Tier 1: Static (instant render, above the fold) ──
  const StaticIcon = CRITICAL[pascal] || STATIC_ALIASES[pascal];
  if (StaticIcon) {
    return (
      <StaticIcon
        size={size}
        color={color}
        strokeWidth={strokeWidth}
        className={className}
      />
    );
  }

  // ── Tier 2: Lazy (on-demand, page content) ──
  const LazyIcon = getLazyIcon(name);
  if (!LazyIcon) {
    if (process.env.NODE_ENV === "development") {
      console.warn(`[AppIcon] "${name}" not found.`);
    }
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyIcon
        size={size}
        color={color}
        strokeWidth={strokeWidth}
        className={className}
      />
    </Suspense>
  );
};

export default AppIcon;
