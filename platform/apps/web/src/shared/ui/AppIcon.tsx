"use client";

import React, { Suspense } from "react";
import {
  Pulse as Activity,
  WarningCircle as AlertCircle,
  ArrowRight,
  ArrowLeft,
  User,
  CaretDown as ChevronDown,
  ShoppingCart,
  Heart,
  Envelope as Mail,
  Package,
  Star,
  Sun,
  Folder,
  Lightning as Zap,
  SpinnerGap as Loader2,
  Check,
  CheckCircle,
  WarningCircle,
  Warning as AlertTriangle,
  Trash,
  Plus,
  Minus,
  ShieldCheck as Shield,
  CaretLeft as ChevronLeft,
  CaretRight as ChevronRight,
  X,
  Truck,
  House as Home,
  MagnifyingGlass as Search,
  WarningCircle as SearchX,
  Spinner as LoaderCircle,
  Coffee,
  Compass,
  GridFour,
  GridFourFill,
  HouseFill as HomeFill,
  SendFill,
  UserFill,
  CompassFill,
} from "@/generated-icons";
import { getLazyIcon, type PhosphorIcon } from "@/icon-library";

function strokeWidthToWeight(strokeWidth?: number): "thin" | "light" | "regular" | "bold" {
  if (!strokeWidth || strokeWidth <= 1) return "light";
  if (strokeWidth <= 1.5) return "light";
  if (strokeWidth <= 2) return "regular";
  return "bold";
}

const CRITICAL: Record<string, PhosphorIcon> = {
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
  WarningCircle,
  AlertTriangle,
  Trash,
  Plus,
  Minus,
  Shield,
  ChevronLeft,
  ChevronRight,
  Home,
  Coffee,
  Compass,
  // Tab-bar glyphs — always critical (no lazy flash on first paint).
  GridFour,
};

const STATIC_ALIASES: Record<string, PhosphorIcon> = {
  Close: X,
  TruckFast: Truck,
  // Mobile tab-bar active fills — always critical (no flash on tab switch).
  HomeFill: HomeFill,
  SendFill: SendFill,
  UserFill: UserFill,
  CompassFill: CompassFill,
  GridFourFill: GridFourFill,
};

interface AppIconProps {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Phosphor weight override — e.g. "fill" for a filled silhouette, or
   *  "duotone". When omitted, derived from `strokeWidth`. */
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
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
  weight: weightProp,
  className = "",
}) => {
  const pascal = toPascalCase(name);
  const weight = weightProp || strokeWidthToWeight(strokeWidth);

  const StaticIcon = CRITICAL[pascal] || STATIC_ALIASES[pascal];
  if (StaticIcon) {
    return (
      <StaticIcon
        size={size}
        color={color}
        weight={weight}
        className={className}
      />
    );
  }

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
        weight={weight}
        className={className}
      />
    </Suspense>
  );
};

export default AppIcon;
