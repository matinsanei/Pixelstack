'use client';

import React from 'react';
import type { LucideIcon } from 'lucide-react';

// Map of icon names to their dynamic imports
// Optimized to avoid loading entire lucide-react module
const ICON_IMPORTS: Record<string, () => Promise<{ default: LucideIcon }>> = {
  AlertCircle: () => import('lucide-react').then(m => ({ default: m.AlertCircle as LucideIcon })),
  AlertOctagon: () => import('lucide-react').then(m => ({ default: m.AlertOctagon as LucideIcon })),
  AlertTriangle: () => import('lucide-react').then(m => ({ default: m.AlertTriangle as LucideIcon })),
  Archive: () => import('lucide-react').then(m => ({ default: m.Archive as LucideIcon })),
  ArrowDown: () => import('lucide-react').then(m => ({ default: m.ArrowDown as LucideIcon })),
  ArrowDownToLine: () => import('lucide-react').then(m => ({ default: m.ArrowDownToLine as LucideIcon })),
  ArrowLeftCircle: () => import('lucide-react').then(m => ({ default: m.ArrowLeftCircle as LucideIcon })),
  ArrowRightCircle: () => import('lucide-react').then(m => ({ default: m.ArrowRightCircle as LucideIcon })),
  ArrowUp: () => import('lucide-react').then(m => ({ default: m.ArrowUp as LucideIcon })),
  ArrowUpFromLine: () => import('lucide-react').then(m => ({ default: m.ArrowUpFromLine as LucideIcon })),
  Award: () => import('lucide-react').then(m => ({ default: m.Award as LucideIcon })),
  BadgeCheck: () => import('lucide-react').then(m => ({ default: m.BadgeCheck as LucideIcon })),
  Banknote: () => import('lucide-react').then(m => ({ default: m.Banknote as LucideIcon })),
  Book: () => import('lucide-react').then(m => ({ default: m.Book as LucideIcon })),
  Bookmark: () => import('lucide-react').then(m => ({ default: m.Bookmark as LucideIcon })),
  Briefcase: () => import('lucide-react').then(m => ({ default: m.Briefcase as LucideIcon })),
  Cable: () => import('lucide-react').then(m => ({ default: m.Cable as LucideIcon })),
  Calendar: () => import('lucide-react').then(m => ({ default: m.Calendar as LucideIcon })),
  Check: () => import('lucide-react').then(m => ({ default: m.Check as LucideIcon })),
  CheckCircle: () => import('lucide-react').then(m => ({ default: m.CheckCircle as LucideIcon })),
  ChevronLeft: () => import('lucide-react').then(m => ({ default: m.ChevronLeft as LucideIcon })),
  ChevronRight: () => import('lucide-react').then(m => ({ default: m.ChevronRight as LucideIcon })),
  ChevronsLeft: () => import('lucide-react').then(m => ({ default: m.ChevronsLeft as LucideIcon })),
  ChevronsRight: () => import('lucide-react').then(m => ({ default: m.ChevronsRight as LucideIcon })),
  Clock: () => import('lucide-react').then(m => ({ default: m.Clock as LucideIcon })),
  Clock3: () => import('lucide-react').then(m => ({ default: m.Clock3 as LucideIcon })),
  CreditCard: () => import('lucide-react').then(m => ({ default: m.CreditCard as LucideIcon })),
  Crown: () => import('lucide-react').then(m => ({ default: m.Crown as LucideIcon })),
  Cpu: () => import('lucide-react').then(m => ({ default: m.Cpu as LucideIcon })),
  Database: () => import('lucide-react').then(m => ({ default: m.Database as LucideIcon })),
  Edit: () => import('lucide-react').then(m => ({ default: m.Edit as LucideIcon })),
  Expand: () => import('lucide-react').then(m => ({ default: m.Expand as LucideIcon })),
  Eye: () => import('lucide-react').then(m => ({ default: m.Eye as LucideIcon })),
  EyeOff: () => import('lucide-react').then(m => ({ default: m.EyeOff as LucideIcon })),
  FileText: () => import('lucide-react').then(m => ({ default: m.FileText as LucideIcon })),
  Filter: () => import('lucide-react').then(m => ({ default: m.Filter as LucideIcon })),
  Flame: () => import('lucide-react').then(m => ({ default: m.Flame as LucideIcon })),
  Folder: () => import('lucide-react').then(m => ({ default: m.Folder as LucideIcon })),
  Gamepad2: () => import('lucide-react').then(m => ({ default: m.Gamepad2 as LucideIcon })),
  Gift: () => import('lucide-react').then(m => ({ default: m.Gift as LucideIcon })),
  Globe: () => import('lucide-react').then(m => ({ default: m.Globe as LucideIcon })),
  Grid: () => import('lucide-react').then(m => ({ default: m.Grid as LucideIcon })),
  Grid3X3: () => import('lucide-react').then(m => ({ default: m.Grid3X3 as LucideIcon })),
  Hash: () => import('lucide-react').then(m => ({ default: m.Hash as LucideIcon })),
  Headphones: () => import('lucide-react').then(m => ({ default: m.Headphones as LucideIcon })),
  HelpCircle: () => import('lucide-react').then(m => ({ default: m.HelpCircle as LucideIcon })),
  History: () => import('lucide-react').then(m => ({ default: m.History as LucideIcon })),
  Inbox: () => import('lucide-react').then(m => ({ default: m.Inbox as LucideIcon })),
  Info: () => import('lucide-react').then(m => ({ default: m.Info as LucideIcon })),
  Laptop: () => import('lucide-react').then(m => ({ default: m.Laptop as LucideIcon })),
  Leaf: () => import('lucide-react').then(m => ({ default: m.Leaf as LucideIcon })),
  Lightbulb: () => import('lucide-react').then(m => ({ default: m.Lightbulb as LucideIcon })),
  Linkedin: () => import('lucide-react').then(m => ({ default: m.Linkedin as LucideIcon })),
  List: () => import('lucide-react').then(m => ({ default: m.List as LucideIcon })),
  Loader2: () => import('lucide-react').then(m => ({ default: m.Loader2 as LucideIcon })),
  LoaderCircle: () => import('lucide-react').then(m => ({ default: m.LoaderCircle as LucideIcon })),
  Lock: () => import('lucide-react').then(m => ({ default: m.Lock as LucideIcon })),
  LogOut: () => import('lucide-react').then(m => ({ default: m.LogOut as LucideIcon })),
  LogIn: () => import('lucide-react').then(m => ({ default: m.LogIn as LucideIcon })),
  MapPin: () => import('lucide-react').then(m => ({ default: m.MapPin as LucideIcon })),
  Maximize2: () => import('lucide-react').then(m => ({ default: m.Maximize2 as LucideIcon })),
  Menu: () => import('lucide-react').then(m => ({ default: m.Menu as LucideIcon })),
  MessageCircle: () => import('lucide-react').then(m => ({ default: m.MessageCircle as LucideIcon })),
  MessageSquare: () => import('lucide-react').then(m => ({ default: m.MessageSquare as LucideIcon })),
  Minus: () => import('lucide-react').then(m => ({ default: m.Minus as LucideIcon })),
  Monitor: () => import('lucide-react').then(m => ({ default: m.Monitor as LucideIcon })),
  Mouse: () => import('lucide-react').then(m => ({ default: m.Mouse as LucideIcon })),
  Keyboard: () => import('lucide-react').then(m => ({ default: m.Keyboard as LucideIcon })),
  Moon: () => import('lucide-react').then(m => ({ default: m.Moon as LucideIcon })),
  Percent: () => import('lucide-react').then(m => ({ default: m.Percent as LucideIcon })),
  Phone: () => import('lucide-react').then(m => ({ default: m.Phone as LucideIcon })),
  Play: () => import('lucide-react').then(m => ({ default: m.Play as LucideIcon })),
  Plus: () => import('lucide-react').then(m => ({ default: m.Plus as LucideIcon })),
  Receipt: () => import('lucide-react').then(m => ({ default: m.Receipt as LucideIcon })),
  Recycle: () => import('lucide-react').then(m => ({ default: m.Recycle as LucideIcon })),
  RefreshCw: () => import('lucide-react').then(m => ({ default: m.RefreshCw as LucideIcon })),
  Rocket: () => import('lucide-react').then(m => ({ default: m.Rocket as LucideIcon })),
  RotateCcW: () => import('lucide-react').then(m => ({ default: m.RotateCcw as LucideIcon })),
  Search: () => import('lucide-react').then(m => ({ default: m.Search as LucideIcon })),
  SearchX: () => import('lucide-react').then(m => ({ default: m.SearchX as LucideIcon })),
  Send: () => import('lucide-react').then(m => ({ default: m.Send as LucideIcon })),
  Settings: () => import('lucide-react').then(m => ({ default: m.Settings as LucideIcon })),
  Share: () => import('lucide-react').then(m => ({ default: m.Share as LucideIcon })),
  Shield: () => import('lucide-react').then(m => ({ default: m.Shield as LucideIcon })),
  ShieldCheck: () => import('lucide-react').then(m => ({ default: m.ShieldCheck as LucideIcon })),
  ShoppingBag: () => import('lucide-react').then(m => ({ default: m.ShoppingBag as LucideIcon })),
  ShoppingBasket: () => import('lucide-react').then(m => ({ default: m.ShoppingBasket as LucideIcon })),
  Sliders: () => import('lucide-react').then(m => ({ default: m.Sliders as LucideIcon })),
  Sparkles: () => import('lucide-react').then(m => ({ default: m.Sparkles as LucideIcon })),
  StarHalf: () => import('lucide-react').then(m => ({ default: m.StarHalf as LucideIcon })),
  Table: () => import('lucide-react').then(m => ({ default: m.Table as LucideIcon })),
  Tag: () => import('lucide-react').then(m => ({ default: m.Tag as LucideIcon })),
  Target: () => import('lucide-react').then(m => ({ default: m.Target as LucideIcon })),
  Ticket: () => import('lucide-react').then(m => ({ default: m.Ticket as LucideIcon })),
  ThumbsUp: () => import('lucide-react').then(m => ({ default: m.ThumbsUp as LucideIcon })),
  TrendingDown: () => import('lucide-react').then(m => ({ default: m.TrendingDown as LucideIcon })),
  TrendingUp: () => import('lucide-react').then(m => ({ default: m.TrendingUp as LucideIcon })),
  Truck: () => import('lucide-react').then(m => ({ default: m.Truck as LucideIcon })),
  Trash: () => import('lucide-react').then(m => ({ default: m.Trash as LucideIcon })),
  Trash2: () => import('lucide-react').then(m => ({ default: m.Trash2 as LucideIcon })),
  Twitter: () => import('lucide-react').then(m => ({ default: m.Twitter as LucideIcon })),
  Video: () => import('lucide-react').then(m => ({ default: m.Video as LucideIcon })),
  Wallet: () => import('lucide-react').then(m => ({ default: m.Wallet as LucideIcon })),
  WifiOff: () => import('lucide-react').then(m => ({ default: m.WifiOff as LucideIcon })),
  X: () => import('lucide-react').then(m => ({ default: m.X as LucideIcon })),
  XCircle: () => import('lucide-react').then(m => ({ default: m.XCircle as LucideIcon })),
  Zap: () => import('lucide-react').then(m => ({ default: m.Zap as LucideIcon })),
  ZoomIn: () => import('lucide-react').then(m => ({ default: m.ZoomIn as LucideIcon })),
  ZoomOut: () => import('lucide-react').then(m => ({ default: m.ZoomOut as LucideIcon })),
};

const ALIASES: Record<string, string> = {
  Close: 'X',
  TruckFast: 'Truck',
  Share2: 'Share',
};

const lazyCache = new Map<string, React.LazyExoticComponent<LucideIcon>>();

function toPascalCase(name: string): string {
  return (
    name.charAt(0).toUpperCase() +
    name.slice(1).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
  );
}

export function getLazyIcon(
  name: string
): React.LazyExoticComponent<LucideIcon> | null {
  const resolved = ALIASES[name] || name;
  const pascal = toPascalCase(resolved);

  const cached = lazyCache.get(pascal);
  if (cached) return cached;

  const importer = ICON_IMPORTS[pascal];
  if (!importer) return null;

  const LazyIcon = React.lazy(importer);
  lazyCache.set(pascal, LazyIcon);
  return LazyIcon;
}

export function getIcon(_name: string): LucideIcon | null {
  return null;
}

export { type LucideIcon };
