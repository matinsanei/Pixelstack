'use client';

import React from 'react';
import type { Icon, IconProps } from '@phosphor-icons/react';

type PhosphorIcon = React.ComponentType<IconProps>;

const ICON_IMPORTS: Record<string, () => Promise<{ default: PhosphorIcon }>> = {
  Activity: () => import('@phosphor-icons/react').then(m => ({ default: m.Pulse })),
  AlertCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.WarningCircle })),
  AlertOctagon: () => import('@phosphor-icons/react').then(m => ({ default: m.WarningOctagon })),
  AlertTriangle: () => import('@phosphor-icons/react').then(m => ({ default: m.Warning })),
  Archive: () => import('@phosphor-icons/react').then(m => ({ default: m.Archive })),
  ArrowDown: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowDown })),
  ArrowDownToLine: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowLineDown })),
  ArrowLeftCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowCircleLeft })),
  ArrowRightCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowCircleRight })),
  ArrowUp: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowUp })),
  ArrowUpFromLine: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowLineUp })),
  Award: () => import('@phosphor-icons/react').then(m => ({ default: m.Trophy })),
  BarChart3: () => import('@phosphor-icons/react').then(m => ({ default: m.ChartBar })),
  Bell: () => import('@phosphor-icons/react').then(m => ({ default: m.Bell })),
  BadgeCheck: () => import('@phosphor-icons/react').then(m => ({ default: m.CheckFat })),
  Banknote: () => import('@phosphor-icons/react').then(m => ({ default: m.Bank })),
  Binary: () => import('@phosphor-icons/react').then(m => ({ default: m.Binary })),
  Book: () => import('@phosphor-icons/react').then(m => ({ default: m.Book })),
  Bookmark: () => import('@phosphor-icons/react').then(m => ({ default: m.Bookmark })),
  Briefcase: () => import('@phosphor-icons/react').then(m => ({ default: m.Briefcase })),
  Bug: () => import('@phosphor-icons/react').then(m => ({ default: m.Bug })),
  Cable: () => import('@phosphor-icons/react').then(m => ({ default: m.Plug })),
  Calendar: () => import('@phosphor-icons/react').then(m => ({ default: m.Calendar })),
  Check: () => import('@phosphor-icons/react').then(m => ({ default: m.Check })),
  CheckCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.CheckCircle })),
  ChevronLeft: () => import('@phosphor-icons/react').then(m => ({ default: m.CaretLeft })),
  ChevronRight: () => import('@phosphor-icons/react').then(m => ({ default: m.CaretRight })),
  ChevronUp: () => import('@phosphor-icons/react').then(m => ({ default: m.CaretUp })),
  ChevronsLeft: () => import('@phosphor-icons/react').then(m => ({ default: m.CaretDoubleLeft })),
  ChevronsRight: () => import('@phosphor-icons/react').then(m => ({ default: m.CaretDoubleRight })),
  Clock: () => import('@phosphor-icons/react').then(m => ({ default: m.Clock })),
  Clock3: () => import('@phosphor-icons/react').then(m => ({ default: m.Clock })),
  CreditCard: () => import('@phosphor-icons/react').then(m => ({ default: m.CreditCard })),
  Crown: () => import('@phosphor-icons/react').then(m => ({ default: m.Crown })),
  Cpu: () => import('@phosphor-icons/react').then(m => ({ default: m.Cpu })),
  Crosshair: () => import('@phosphor-icons/react').then(m => ({ default: m.Crosshair })),
  Database: () => import('@phosphor-icons/react').then(m => ({ default: m.Database })),
  Edit: () => import('@phosphor-icons/react').then(m => ({ default: m.PencilSimple })),
  Expand: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowsOut })),
  Eye: () => import('@phosphor-icons/react').then(m => ({ default: m.Eye })),
  EyeOff: () => import('@phosphor-icons/react').then(m => ({ default: m.EyeSlash })),
  FileText: () => import('@phosphor-icons/react').then(m => ({ default: m.FileText })),
  Filter: () => import('@phosphor-icons/react').then(m => ({ default: m.Funnel })),
  Flame: () => import('@phosphor-icons/react').then(m => ({ default: m.Flame })),
  Folder: () => import('@phosphor-icons/react').then(m => ({ default: m.Folder })),
  Gamepad2: () => import('@phosphor-icons/react').then(m => ({ default: m.GameController })),
  Gift: () => import('@phosphor-icons/react').then(m => ({ default: m.Gift })),
  Globe: () => import('@phosphor-icons/react').then(m => ({ default: m.Globe })),
  Grid: () => import('@phosphor-icons/react').then(m => ({ default: m.GridFour })),
  Grid3X3: () => import('@phosphor-icons/react').then(m => ({ default: m.GridNine })),
  Hash: () => import('@phosphor-icons/react').then(m => ({ default: m.Hash })),
  Headphones: () => import('@phosphor-icons/react').then(m => ({ default: m.Headphones })),
  HelpCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.Info })),
  History: () => import('@phosphor-icons/react').then(m => ({ default: m.ClockCounterClockwise })),
  Inbox: () => import('@phosphor-icons/react').then(m => ({ default: m.Tray })),
  Info: () => import('@phosphor-icons/react').then(m => ({ default: m.Info })),
  Laptop: () => import('@phosphor-icons/react').then(m => ({ default: m.Laptop })),
  Layers: () => import('@phosphor-icons/react').then(m => ({ default: m.Stack })),
  Leaf: () => import('@phosphor-icons/react').then(m => ({ default: m.Leaf })),
  Lightbulb: () => import('@phosphor-icons/react').then(m => ({ default: m.Lightbulb })),
  Linkedin: () => import('@phosphor-icons/react').then(m => ({ default: m.LinkedinLogo })),
  List: () => import('@phosphor-icons/react').then(m => ({ default: m.List })),
  Loader2: () => import('@phosphor-icons/react').then(m => ({ default: m.SpinnerGap })),
  LoaderCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.Spinner })),
  Lock: () => import('@phosphor-icons/react').then(m => ({ default: m.Lock })),
  LogOut: () => import('@phosphor-icons/react').then(m => ({ default: m.SignOut })),
  LogIn: () => import('@phosphor-icons/react').then(m => ({ default: m.SignIn })),
  MapPin: () => import('@phosphor-icons/react').then(m => ({ default: m.MapPin })),
  Maximize2: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowsOutSimple })),
  Menu: () => import('@phosphor-icons/react').then(m => ({ default: m.List })),
  MessageCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.ChatCircle })),
  MessageSquare: () => import('@phosphor-icons/react').then(m => ({ default: m.ChatCircle })),
  Minus: () => import('@phosphor-icons/react').then(m => ({ default: m.Minus })),
  Monitor: () => import('@phosphor-icons/react').then(m => ({ default: m.Monitor })),
  Mouse: () => import('@phosphor-icons/react').then(m => ({ default: m.Mouse })),
  Keyboard: () => import('@phosphor-icons/react').then(m => ({ default: m.Keyboard })),
  Moon: () => import('@phosphor-icons/react').then(m => ({ default: m.Moon })),
  Network: () => import('@phosphor-icons/react').then(m => ({ default: m.Network })),
  Percent: () => import('@phosphor-icons/react').then(m => ({ default: m.Percent })),
  Phone: () => import('@phosphor-icons/react').then(m => ({ default: m.Phone })),
  Play: () => import('@phosphor-icons/react').then(m => ({ default: m.Play })),
  Plus: () => import('@phosphor-icons/react').then(m => ({ default: m.Plus })),
  Receipt: () => import('@phosphor-icons/react').then(m => ({ default: m.Receipt })),
  Recycle: () => import('@phosphor-icons/react').then(m => ({ default: m.Recycle })),
  RefreshCw: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowsClockwise })),
  Rocket: () => import('@phosphor-icons/react').then(m => ({ default: m.Rocket })),
  RotateCcW: () => import('@phosphor-icons/react').then(m => ({ default: m.ArrowCounterClockwise })),
  Search: () => import('@phosphor-icons/react').then(m => ({ default: m.MagnifyingGlass })),
  SearchX: () => import('@phosphor-icons/react').then(m => ({ default: m.WarningCircle })),
  Send: () => import('@phosphor-icons/react').then(m => ({ default: m.PaperPlaneRight })),
  Server: () => import('@phosphor-icons/react').then(m => ({ default: m.HardDrive })),
  Settings: () => import('@phosphor-icons/react').then(m => ({ default: m.GearSix })),
  Share: () => import('@phosphor-icons/react').then(m => ({ default: m.ShareNetwork })),
  Shield: () => import('@phosphor-icons/react').then(m => ({ default: m.Shield })),
  ShieldCheck: () => import('@phosphor-icons/react').then(m => ({ default: m.ShieldCheck })),
  ShoppingBag: () => import('@phosphor-icons/react').then(m => ({ default: m.ShoppingBag })),
  ShoppingBasket: () => import('@phosphor-icons/react').then(m => ({ default: m.ShoppingBag })),
  Sliders: () => import('@phosphor-icons/react').then(m => ({ default: m.SlidersHorizontal })),
  Sparkles: () => import('@phosphor-icons/react').then(m => ({ default: m.Sparkle })),
  StarHalf: () => import('@phosphor-icons/react').then(m => ({ default: m.StarHalf })),
  Table: () => import('@phosphor-icons/react').then(m => ({ default: m.Table })),
  Tag: () => import('@phosphor-icons/react').then(m => ({ default: m.Tag })),
  Target: () => import('@phosphor-icons/react').then(m => ({ default: m.Target })),
  Ticket: () => import('@phosphor-icons/react').then(m => ({ default: m.Ticket })),
  ThumbsUp: () => import('@phosphor-icons/react').then(m => ({ default: m.ThumbsUp })),
  TrendingDown: () => import('@phosphor-icons/react').then(m => ({ default: m.TrendDown })),
  TrendingUp: () => import('@phosphor-icons/react').then(m => ({ default: m.TrendUp })),
  Truck: () => import('@phosphor-icons/react').then(m => ({ default: m.Truck })),
  Trash: () => import('@phosphor-icons/react').then(m => ({ default: m.Trash })),
  Trash2: () => import('@phosphor-icons/react').then(m => ({ default: m.Trash })),
  Twitter: () => import('@phosphor-icons/react').then(m => ({ default: m.TwitterLogo })),
  Video: () => import('@phosphor-icons/react').then(m => ({ default: m.Video })),
  Wallet: () => import('@phosphor-icons/react').then(m => ({ default: m.Wallet })),
  WifiOff: () => import('@phosphor-icons/react').then(m => ({ default: m.WifiSlash })),
  X: () => import('@phosphor-icons/react').then(m => ({ default: m.X })),
  XCircle: () => import('@phosphor-icons/react').then(m => ({ default: m.XCircle })),
  Zap: () => import('@phosphor-icons/react').then(m => ({ default: m.Lightning })),
  ZoomIn: () => import('@phosphor-icons/react').then(m => ({ default: m.MagnifyingGlassPlus })),
  ZoomOut: () => import('@phosphor-icons/react').then(m => ({ default: m.MagnifyingGlassMinus })),
};

const ALIASES: Record<string, string> = {
  Close: 'X',
  TruckFast: 'Truck',
  Share2: 'Share',
};

const lazyCache = new Map<string, React.LazyExoticComponent<PhosphorIcon>>();

function toPascalCase(name: string): string {
  return (
    name.charAt(0).toUpperCase() +
    name.slice(1).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
  );
}

export function getLazyIcon(
  name: string
): React.LazyExoticComponent<PhosphorIcon> | null {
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

export function getIcon(_name: string): PhosphorIcon | null {
  return null;
}

export type { PhosphorIcon };
