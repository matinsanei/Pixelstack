import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import Icon from '../AppIcon';
import Button from './Button';

// Navigation items for the SaaS dashboard
const NAV_ITEMS = [
  { label: 'Executive', path: '/executive-overview-dashboard', icon: 'BarChart3', desc: 'Strategic overview and KPIs' },
  { label: 'Operations', path: '/operations-command-center', icon: 'Command', desc: 'Real-time operations center' },
  { label: 'Sales', path: '/sales-analytics-dashboard', icon: 'TrendingUp', desc: 'Revenue and sales analytics' },
  { label: 'Customers', path: '/customer-intelligence-hub', icon: 'Users', desc: 'Customer insights and segmentation' },
  { label: 'Finance', path: '/financial-performance-dashboard', icon: 'DollarSign', desc: 'Financial performance and reporting' },
  { label: 'Products', path: '/product-catalog-management', icon: 'Package', desc: 'Product catalog management' },
  { label: 'Comments', path: '/comment-management', icon: 'MessageSquare', desc: 'Review and manage user comments' },
  { label: 'Tickets', path: '/ticket-management', icon: 'LifeBuoy', desc: 'Support ticket management' },
];

const Header = () => {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  const activeItem = NAV_ITEMS.find((item) => item.path === pathname);

  useEffect(() => {
    console.log('🎨 Applying theme class:', theme);
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = (source = 'unknown') => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    console.log(`🌓 Toggling theme to: ${newTheme} (source: ${source})`);
    setTheme(newTheme);
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface border-b border-border dark:border-slate-700 shadow-sm dark:shadow-2xl transition-colors duration-300">
      <div className="flex items-center justify-between px-6 py-4 h-16">
        {/* Logo */}
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-sm">
            <Icon name="Zap" size={24} color="#FFFFFF" />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold text-text-primary">PixelStack</span>
            <span className="text-xs text-text-muted font-medium">Enterprise Dashboard</span>
          </div>
        </div>

        {/* Desktop Navigation */}
        <nav className="hidden xl:flex items-center space-x-1">
          {NAV_ITEMS.map(({ path, label, icon, desc }, index) => {
            const isActive = pathname === path;

            return (
              <Link
                key={index}
                to={path}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-200 font-medium ${isActive
                  ? 'bg-primary text-primary-foreground shadow-md'
                  : 'text-text-secondary hover:text-text-primary hover:bg-background'
                  }`}
                title={desc}
              >
                <Icon
                  name={icon}
                  className={isActive ? 'text-primary-foreground' : 'text-text-muted group-hover:text-text-primary'}
                />
                <span className="text-sm">{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Menu */}
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            onClick={toggleTheme}
            className="p-2 transition-colors duration-200"
            aria-label="Toggle theme"
          >
            <Icon
              name={theme === 'light' ? 'Moon' : 'Sun'}
              size={20}
              className="text-text-secondary"
            />
          </Button>

          <Button
            variant="ghost"
            className="xl:hidden p-2 text-text-secondary"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="Menu" size={24} />
          </Button>

          <div className="hidden md:flex items-center space-x-3">
            <Link to="/admin-settings" className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-background transition-colors duration-200">
              <Icon name="Settings" size={16} className="text-text-secondary" />
              <span className="text-sm font-medium text-text-primary">Settings</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden fixed inset-0 z-50 bg-surface flex flex-col shadow-xl dark:shadow-2xl transition-colors duration-300">
          <div className="flex items-center justify-between p-6 border-b border-border dark:border-slate-700">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Icon name="Zap" size={24} color="#FFFFFF" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-text-primary">PixelStack</h1>
                <span className="text-xs text-text-muted font-medium">Enterprise Dashboard</span>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="ghost"
                onClick={() => toggleTheme('mobile-nav')}
                className="p-2 text-text-secondary"
                aria-label="Toggle theme"
              >
                <Icon name={theme === 'light' ? 'Moon' : 'Sun'} size={20} />
              </Button>
              <Button
                variant="ghost"
                className="p-2 text-slate-600 dark:text-gray-300"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <Icon name="X" size={24} />
              </Button>
            </div>
          </div>

          <nav className="flex-1 p-6">
            <div className="space-y-2">
              {NAV_ITEMS.map(({ path, label, icon, desc }, index) => {
                const isActive = pathname === path;

                return (
                  <Link
                    key={index}
                    to={path}
                    className={`flex items-center space-x-3 p-4 rounded-lg transition-all duration-200 ${isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-text-secondary hover:text-text-primary hover:bg-background'
                      }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Icon
                      name={icon}
                      size={20}
                      className={isActive ? 'text-primary-foreground' : 'text-text-muted'}
                    />
                    <div className="flex-1">
                      <div className="font-medium">{label}</div>
                      <div className="text-sm text-text-muted">{desc}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* User Section */}
          <div className="p-6 border-t border-border dark:border-slate-700">
            <Link to="/admin-settings" className="flex items-center space-x-3 hover:bg-background p-2 rounded-lg transition-colors duration-200">
              <div className="w-10 h-10 bg-background rounded-full flex items-center justify-center border border-border dark:border-slate-700">
                <Icon name="Settings" size={20} className="text-text-secondary" />
              </div>
              <div>
                <div className="font-medium text-text-primary">Settings</div>
                <div className="text-sm text-text-muted">Manage your account</div>
              </div>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;