import {
  LayoutDashboard,
  Package,
  Database,
  Target,
  Settings,
  ClipboardCheck,
  BookOpen,      // یا Rocket, Trophy, Sparkles, Compass
} from 'lucide-react';

export const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, shortcut: '1' },
  { path: '/instructions', label: 'instructions', icon: BookOpen, shortcut: '2' },
  { path: '/component-vault', label: 'Component Vault', icon: Database, shortcut: '3' },
  { path: '/plugins', label: 'Plugins', icon: Package, shortcut: '4' },
  { path: '/ab-testing', label: 'A/B Testing', icon: Target, shortcut: '5' },
  { path: '/e2e-complete', label: 'E2E Complete', icon: ClipboardCheck, shortcut: '6' },
  { path: '/settings', label: 'Settings', icon: Settings, shortcut: '7' },
];

export const getNavItemByPath = (path) => navItems.find(item => item.path === path);