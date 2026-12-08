'use client';

import React from 'react';
type IconProps = React.SVGProps<SVGSVGElement> & { size?: number; weight?: string; className?: string; color?: string };

type PhosphorIcon = React.ComponentType<IconProps>;

const ICON_IMPORTS: Record<string, () => Promise<{ default: PhosphorIcon }>> = {
  Activity: () => import('./generated-icons').then(m => ({ default: m.Pulse })),
  AlertCircle: () => import('./generated-icons').then(m => ({ default: m.WarningCircle })),
  AlertOctagon: () => import('./generated-icons').then(m => ({ default: m.WarningOctagon })),
  AlertTriangle: () => import('./generated-icons').then(m => ({ default: m.Warning })),
  Archive: () => import('./generated-icons').then(m => ({ default: m.Archive })),
  ArrowDown: () => import('./generated-icons').then(m => ({ default: m.ArrowDown })),
  ArrowDownToLine: () => import('./generated-icons').then(m => ({ default: m.ArrowLineDown })),
  ArrowLeftCircle: () => import('./generated-icons').then(m => ({ default: m.ArrowCircleLeft })),
  ArrowRightCircle: () => import('./generated-icons').then(m => ({ default: m.ArrowCircleRight })),
  ArrowUp: () => import('./generated-icons').then(m => ({ default: m.ArrowUp })),
  ArrowUpFromLine: () => import('./generated-icons').then(m => ({ default: m.ArrowLineUp })),
  Award: () => import('./generated-icons').then(m => ({ default: m.Trophy })),
  BarChart3: () => import('./generated-icons').then(m => ({ default: m.ChartBar })),
  Bell: () => import('./generated-icons').then(m => ({ default: m.Bell })),
  BadgeCheck: () => import('./generated-icons').then(m => ({ default: m.CheckFat })),
  Banknote: () => import('./generated-icons').then(m => ({ default: m.Bank })),
  Binary: () => import('./generated-icons').then(m => ({ default: m.Binary })),
  Book: () => import('./generated-icons').then(m => ({ default: m.Book })),
  Bookmark: () => import('./generated-icons').then(m => ({ default: m.Bookmark })),
  Briefcase: () => import('./generated-icons').then(m => ({ default: m.Briefcase })),
  Bug: () => import('./generated-icons').then(m => ({ default: m.Bug })),
  Cable: () => import('./generated-icons').then(m => ({ default: m.Plug })),
  Calendar: () => import('./generated-icons').then(m => ({ default: m.Calendar })),
  Check: () => import('./generated-icons').then(m => ({ default: m.Check })),
  CheckCircle: () => import('./generated-icons').then(m => ({ default: m.CheckCircle })),
  ChevronLeft: () => import('./generated-icons').then(m => ({ default: m.CaretLeft })),
  ChevronRight: () => import('./generated-icons').then(m => ({ default: m.CaretRight })),
  ChevronUp: () => import('./generated-icons').then(m => ({ default: m.CaretUp })),
  ChevronsLeft: () => import('./generated-icons').then(m => ({ default: m.CaretDoubleLeft })),
  ChevronsRight: () => import('./generated-icons').then(m => ({ default: m.CaretDoubleRight })),
  Clock: () => import('./generated-icons').then(m => ({ default: m.Clock })),
  Clock3: () => import('./generated-icons').then(m => ({ default: m.Clock })),
  CreditCard: () => import('./generated-icons').then(m => ({ default: m.CreditCard })),
  Crown: () => import('./generated-icons').then(m => ({ default: m.Crown })),
  Cpu: () => import('./generated-icons').then(m => ({ default: m.Cpu })),
  Crosshair: () => import('./generated-icons').then(m => ({ default: m.Crosshair })),
  Database: () => import('./generated-icons').then(m => ({ default: m.Database })),
  Edit: () => import('./generated-icons').then(m => ({ default: m.PencilSimple })),
  Expand: () => import('./generated-icons').then(m => ({ default: m.ArrowsOut })),
  Eye: () => import('./generated-icons').then(m => ({ default: m.Eye })),
  EyeOff: () => import('./generated-icons').then(m => ({ default: m.EyeSlash })),
  FileText: () => import('./generated-icons').then(m => ({ default: m.FileText })),
  Filter: () => import('./generated-icons').then(m => ({ default: m.Funnel })),
  Flame: () => import('./generated-icons').then(m => ({ default: m.Flame })),
  Folder: () => import('./generated-icons').then(m => ({ default: m.Folder })),
  Gamepad2: () => import('./generated-icons').then(m => ({ default: m.GameController })),
  Gear: () => import('./generated-icons').then(m => ({ default: m.GearSix })),
  Gift: () => import('./generated-icons').then(m => ({ default: m.Gift })),
  Globe: () => import('./generated-icons').then(m => ({ default: m.Globe })),
  Grid: () => import('./generated-icons').then(m => ({ default: m.GridFour })),
  Grid3X3: () => import('./generated-icons').then(m => ({ default: m.GridNine })),
  Hash: () => import('./generated-icons').then(m => ({ default: m.Hash })),
  Headphones: () => import('./generated-icons').then(m => ({ default: m.Headphones })),
  HelpCircle: () => import('./generated-icons').then(m => ({ default: m.Info })),
  History: () => import('./generated-icons').then(m => ({ default: m.ClockCounterClockwise })),
  Inbox: () => import('./generated-icons').then(m => ({ default: m.Tray })),
  Info: () => import('./generated-icons').then(m => ({ default: m.Info })),
  Laptop: () => import('./generated-icons').then(m => ({ default: m.Laptop })),
  Layers: () => import('./generated-icons').then(m => ({ default: m.Stack })),
  Leaf: () => import('./generated-icons').then(m => ({ default: m.Leaf })),
  Lightbulb: () => import('./generated-icons').then(m => ({ default: m.Lightbulb })),
  Linkedin: () => import('./generated-icons').then(m => ({ default: m.LinkedinLogo })),
  List: () => import('./generated-icons').then(m => ({ default: m.List })),
  Loader2: () => import('./generated-icons').then(m => ({ default: m.SpinnerGap })),
  LoaderCircle: () => import('./generated-icons').then(m => ({ default: m.Spinner })),
  Lock: () => import('./generated-icons').then(m => ({ default: m.Lock })),
  LogOut: () => import('./generated-icons').then(m => ({ default: m.SignOut })),
  LogIn: () => import('./generated-icons').then(m => ({ default: m.SignIn })),
  MapPin: () => import('./generated-icons').then(m => ({ default: m.MapPin })),
  Maximize2: () => import('./generated-icons').then(m => ({ default: m.ArrowsOutSimple })),
  Menu: () => import('./generated-icons').then(m => ({ default: m.List })),
  MessageCircle: () => import('./generated-icons').then(m => ({ default: m.ChatCircle })),
  MessageSquare: () => import('./generated-icons').then(m => ({ default: m.ChatCircle })),
  Minus: () => import('./generated-icons').then(m => ({ default: m.Minus })),
  Monitor: () => import('./generated-icons').then(m => ({ default: m.Monitor })),
  Mouse: () => import('./generated-icons').then(m => ({ default: m.Mouse })),
  Keyboard: () => import('./generated-icons').then(m => ({ default: m.Keyboard })),
  Moon: () => import('./generated-icons').then(m => ({ default: m.Moon })),
  Network: () => import('./generated-icons').then(m => ({ default: m.Network })),
  Percent: () => import('./generated-icons').then(m => ({ default: m.Percent })),
  Pencil: () => import('./generated-icons').then(m => ({ default: m.PencilSimple })),
  Phone: () => import('./generated-icons').then(m => ({ default: m.Phone })),
  Play: () => import('./generated-icons').then(m => ({ default: m.Play })),
  Plus: () => import('./generated-icons').then(m => ({ default: m.Plus })),
  Receipt: () => import('./generated-icons').then(m => ({ default: m.Receipt })),
  Recycle: () => import('./generated-icons').then(m => ({ default: m.Recycle })),
  RefreshCw: () => import('./generated-icons').then(m => ({ default: m.ArrowsClockwise })),
  Rocket: () => import('./generated-icons').then(m => ({ default: m.Rocket })),
  RotateCcW: () => import('./generated-icons').then(m => ({ default: m.ArrowCounterClockwise })),
  Search: () => import('./generated-icons').then(m => ({ default: m.MagnifyingGlass })),
  SearchX: () => import('./generated-icons').then(m => ({ default: m.WarningCircle })),
  Send: () => import('./generated-icons').then(m => ({ default: m.PaperPlaneRight })),
  Compass: () => import('./generated-icons').then(m => ({ default: m.Compass })),
  HomeFill: () => import('./generated-icons').then(m => ({ default: m.HouseFill })),
  SendFill: () => import('./generated-icons').then(m => ({ default: m.SendFill })),
  UserFill: () => import('./generated-icons').then(m => ({ default: m.UserFill })),
  CompassFill: () => import('./generated-icons').then(m => ({ default: m.CompassFill })),
  Server: () => import('./generated-icons').then(m => ({ default: m.HardDrive })),
  Settings: () => import('./generated-icons').then(m => ({ default: m.GearSix })),
  Share: () => import('./generated-icons').then(m => ({ default: m.ShareNetwork })),
  Shield: () => import('./generated-icons').then(m => ({ default: m.Shield })),
  ShieldCheck: () => import('./generated-icons').then(m => ({ default: m.ShieldCheck })),
  ShoppingBag: () => import('./generated-icons').then(m => ({ default: m.ShoppingBag })),
  ShoppingBasket: () => import('./generated-icons').then(m => ({ default: m.ShoppingBag })),
  Sliders: () => import('./generated-icons').then(m => ({ default: m.SlidersHorizontal })),
  Sparkles: () => import('./generated-icons').then(m => ({ default: m.Sparkle })),
  StarHalf: () => import('./generated-icons').then(m => ({ default: m.StarHalf })),
  Table: () => import('./generated-icons').then(m => ({ default: m.Table })),
  Tag: () => import('./generated-icons').then(m => ({ default: m.Tag })),
  Target: () => import('./generated-icons').then(m => ({ default: m.Target })),
  Ticket: () => import('./generated-icons').then(m => ({ default: m.Ticket })),
  ThumbsUp: () => import('./generated-icons').then(m => ({ default: m.ThumbsUp })),
  TrendingDown: () => import('./generated-icons').then(m => ({ default: m.TrendDown })),
  TrendingUp: () => import('./generated-icons').then(m => ({ default: m.TrendUp })),
  Truck: () => import('./generated-icons').then(m => ({ default: m.Truck })),
  Trash: () => import('./generated-icons').then(m => ({ default: m.Trash })),
  Trash2: () => import('./generated-icons').then(m => ({ default: m.Trash })),
  Twitter: () => import('./generated-icons').then(m => ({ default: m.TwitterLogo })),
  UserPlus: () => import('./generated-icons').then(m => ({ default: m.UserPlus })),
  Video: () => import('./generated-icons').then(m => ({ default: m.Video })),
  Wallet: () => import('./generated-icons').then(m => ({ default: m.Wallet })),
  WifiOff: () => import('./generated-icons').then(m => ({ default: m.WifiSlash })),
  X: () => import('./generated-icons').then(m => ({ default: m.X })),
  XCircle: () => import('./generated-icons').then(m => ({ default: m.XCircle })),
  Zap: () => import('./generated-icons').then(m => ({ default: m.Lightning })),
  ZoomIn: () => import('./generated-icons').then(m => ({ default: m.MagnifyingGlassPlus })),
  ZoomOut: () => import('./generated-icons').then(m => ({ default: m.MagnifyingGlassMinus })),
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
  if (!importer) {
    // Fallback: resolve any other generated icon by exact export name
    const fallback = () => import('./generated-icons').then((m: any) => ({ default: m[pascal] || m.Question }));
    const LazyFallback = React.lazy(fallback);
    lazyCache.set(pascal, LazyFallback);
    return LazyFallback;
  }

  const LazyIcon = React.lazy(importer);
  lazyCache.set(pascal, LazyIcon);
  return LazyIcon;
}

export function getIcon(_name: string): PhosphorIcon | null {
  return null;
}

export type { PhosphorIcon };
