import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  MessageSquare,
  ShieldAlert,
  Ticket,
  Users,
  ShoppingCart,
  Settings,
  Menu,
  X,
  Hexagon,
  ShieldCheck,
  Package,
  Printer,
  Warehouse,
} from 'lucide-react';
import LanguageSwitcher from '../LanguageSwitcher';

// Only the essential navigation items for the operational admin panel
const NAV_ITEMS = [
  { labelKey: 'dashboard', path: '/', icon: LayoutDashboard },
  { labelKey: 'moderation', path: '/social-moderation', icon: ShieldAlert },
  { labelKey: 'comments', path: '/comment-management', icon: MessageSquare },
  { labelKey: 'tickets', path: '/ticket-management', icon: Ticket },
  { labelKey: 'members', path: '/members', icon: Users },
  { labelKey: 'roles', path: '/role-management', icon: ShieldCheck },
  { labelKey: 'orders', path: '/orders', icon: Package },
  { labelKey: 'inventory', path: '/inventory', icon: Warehouse },
  { labelKey: 'printers', path: '/printers', icon: Printer },
  { labelKey: 'carts', path: '/carts', icon: ShoppingCart },
];

const Header = () => {
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile menu on route change
  const handleNavClick = () => setMobileMenuOpen(false);

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-black border-b border-white/10">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 h-16">
        {/* Logo / Home */}
        <Link to="/" className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
            <Hexagon className="w-5 h-5 text-indigo-400" />
          </div>
          <span className="text-lg font-semibold text-white tracking-tight">PixelStack</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map(({ path, labelKey, icon: Icon }) => {
            const isActive = pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    : 'text-neutral-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t(`header:${labelKey}`)}
              </Link>
            );
          })}
        </nav>

        {/* Right side: Language + Settings + Mobile menu toggle */}
        <div className="flex items-center gap-3">
          <LanguageSwitcher compact />

          <Link
            to="/admin-settings"
            className="hidden md:flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <Settings className="w-4 h-4" />
            <span>{t('header:settings')}</span>
          </Link>

          {/* Mobile menu button */}
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
            aria-label={t('header:openMenu')}
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black flex flex-col">
          {/* Top bar */}
          <div className="flex items-center justify-between px-6 py-3 h-16 border-b border-white/10">
            <Link to="/" onClick={handleNavClick} className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                <Hexagon className="w-5 h-5 text-indigo-400" />
              </div>
              <span className="text-lg font-semibold text-white">PixelStack</span>
            </Link>
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
              aria-label={t('header:closeMenu')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Language row */}
          <div className="flex items-center gap-2 p-6 pb-2">
            <LanguageSwitcher />
            <span className="text-sm text-neutral-400">{t('common:languageLabel')}</span>
          </div>

          {/* Navigation items */}
          <nav className="flex-1 p-6 pt-1 space-y-1">
            {NAV_ITEMS.map(({ path, labelKey, icon: Icon }) => {
              const isActive = pathname === path;
              return (
                <Link
                  key={path}
                  to={path}
                  onClick={handleNavClick}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-base font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-neutral-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {t(`header:${labelKey}`)}
                </Link>
              );
            })}
          </nav>

          {/* Mobile Settings link */}
          <div className="p-6 border-t border-white/10">
            <Link
              to="/admin-settings"
              onClick={handleNavClick}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-base text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <Settings className="w-5 h-5" />
              {t('header:settings')}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;