import {
  LayoutDashboard,
  Package,
  Database,
  Settings,
  BookOpen,
  Brain,
} from 'lucide-react';

export const navItems = [
  { path: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, shortcut: '1' },
  { path: '/instructions', labelKey: 'nav.docs', icon: BookOpen, shortcut: '2' },
  { path: '/component-vault', labelKey: 'nav.components', icon: Database, shortcut: '3' },
  { path: '/plugins', labelKey: 'nav.plugins', icon: Package, shortcut: '4' },
  { path: '/ai-generator', labelKey: 'nav.aiGenerator', icon: Brain, shortcut: '5' },
  { path: '/settings', labelKey: 'nav.settings', icon: Settings, shortcut: '6' },
];

export const getNavItemByPath = (path) => navItems.find(item => item.path === path);
