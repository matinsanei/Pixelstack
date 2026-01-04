import React, { useState } from 'react';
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
];

const Header = () => {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((item) => item.path === pathname);

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-white border-b border-slate-200 shadow-sm">
      <div className="flex items-center justify-between px-6 py-4 h-16">
        {/* Logo */}
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-sm">
            <Icon name="Zap" size={24} color="#FFFFFF" />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold text-slate-900">IgniteStack</span>
            <span className="text-xs text-slate-500 font-medium">Enterprise Dashboard</span>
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
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-all duration-200 font-medium ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
                title={desc}
              >
                <Icon name={icon} size={18} color={isActive ? '#FFFFFF' : '#64748b'} />
                <span className="text-sm">{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Menu */}
        <div className="flex items-center space-x-4">
          <Button
            variant="ghost"
            className="xl:hidden p-2"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="Menu" size={24} color="#64748b" />
          </Button>

          <div className="hidden md:flex items-center space-x-3">
            <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center">
              <Icon name="User" size={16} color="#64748b" />
            </div>
            <span className="text-sm font-medium text-slate-700">Admin</span>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="xl:hidden fixed inset-0 z-50 bg-white flex flex-col shadow-xl">
          <div className="flex items-center justify-between p-6 border-b border-slate-200">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                <Icon name="Zap" size={24} color="#FFFFFF" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">IgniteStack</h1>
                <span className="text-xs text-slate-500 font-medium">Enterprise Dashboard</span>
              </div>
            </div>
            <Button
              variant="ghost"
              className="p-2"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
            >
              <Icon name="X" size={24} color="#64748b" />
            </Button>
          </div>

          <nav className="flex-1 p-6">
            <div className="space-y-2">
              {NAV_ITEMS.map(({ path, label, icon, desc }, index) => {
                const isActive = pathname === path;

                return (
                  <Link
                    key={index}
                    to={path}
                    className={`flex items-center space-x-3 p-4 rounded-lg transition-all duration-200 ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Icon name={icon} size={20} color={isActive ? '#FFFFFF' : '#64748b'} />
                    <div className="flex-1">
                      <div className="font-medium">{label}</div>
                      <div className="text-sm text-slate-500">{desc}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* User Section */}
          <div className="p-6 border-t border-slate-200">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
                <Icon name="User" size={20} color="#64748b" />
              </div>
              <div>
                <div className="font-medium text-slate-900">Admin User</div>
                <div className="text-sm text-slate-500">admin@company.com</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;