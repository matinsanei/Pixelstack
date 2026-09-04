import {
  LayoutDashboard,
  Package,
  Database,
  Settings,
  BookOpen,
  Brain,
  Target,
} from 'lucide-react';

export const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard, shortcut: '1' },
  { path: '/instructions', label: 'Docs', icon: BookOpen, shortcut: '2' },
  { path: '/component-vault', label: 'Components', icon: Database, shortcut: '3' },
  { path: '/plugins', label: 'Plugins', icon: Package, shortcut: '4' },
  { path: '/ai-generator', label: 'AI Generator', icon: Brain, shortcut: '5' },
  { path: '/ab-testing', label: 'A/B Testing', icon: Target, shortcut: '6' },
  { path: '/settings', label: 'Settings', icon: Settings, shortcut: '7' },
];

export const getNavItemByPath = (path) => navItems.find(item => item.path === path);