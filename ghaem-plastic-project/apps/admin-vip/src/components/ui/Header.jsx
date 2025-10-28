import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import Icon from '../AppIcon';
import Button from './Button';

// Updated to use Link instead of <a> for proper SPA navigation with basename

const NAV_ITEMS = [
  { label: 'نمای اجرایی', path: '/executive-overview-dashboard', icon: 'BarChart3', desc: 'داشبورد استراتژیک با نظارت جامع KPI' },
  { label: 'مرکز عملیات', path: '/operations-command-center', icon: 'Command', desc: 'مرکز فرماندهی عملیاتی بلادرنگ' },
  { label: 'تحلیل فروش', path: '/sales-analytics-dashboard', icon: 'TrendingUp', desc: 'هوش درآمدی و عملکرد فروش' },
  { label: 'هوش مشتری', path: '/customer-intelligence-hub', icon: 'Users', desc: 'تحلیل رفتار مشتری و بخش‌بندی' },
  { label: 'عملکرد مالی', path: '/financial-performance-dashboard', icon: 'DollarSign', desc: 'گزارش مالی جامع و انطباق' },
  { label: 'کاتالوگ محصولات', path: '/product-catalog-management', icon: 'Package', desc: 'مدیریت کاتالوگ و موجودی محصولات' },
];

const Header = () => {
  const { pathname } = useLocation();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [isConnected, setIsConnected] = useState(true);
  const [alertCount, setAlertCount] = useState(3);
  const [dateRange, setDateRange] = useState('7d');
  const [currency, setCurrency] = useState('IRR');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    const updateTimer = setInterval(() => setLastUpdate(new Date()), 30000);
    return () => {
      clearInterval(timer);
      clearInterval(updateTimer);
    };
  }, []);

  const formatTime = (date) =>
    date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  const formatLastUpdate = (date) => {
    const diff = Math.floor((new Date() - date) / 1000);
    return diff < 60 ? `${diff} ثانیه پیش` : diff < 3600 ? `${Math.floor(diff / 60)} دقیقه پیش` : `${Math.floor(diff / 3600)} ساعت پیش`;
  };

  const activeItem = NAV_ITEMS.find((item) => item.path === pathname);

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-surface border-b border-border">
      <div className="flex items-center justify-between px-4 md:px-8 py-4 h-16">
        {/* لوگو */}
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <div className="w-8 h-8 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
            <Icon name="Zap" size={20} color="#FFFFFF" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-lg font-semibold text-text-primary">IgniteStack</span>
            <span className="text-xs text-text-secondary mt-0.5">مرکز فرماندهی</span>
          </div>
        </div>

        {/* منوی دسکتاپ */}
        <nav className="hidden xl:flex items-center space-x-4 2xl:space-x-8 rtl:space-x-reverse">
          {NAV_ITEMS.map(({ path, label, icon, desc }, index) => {
            const isActive = pathname === path;
            const isOperations = path === '/operations-command-center';

            return (
              <div key={index} className="relative">
                <Link
                  to={path}
                  className={`flex items-center space-x-2 rtl:space-x-reverse px-4 py-2 rounded-lg transition-all duration-200 ${
                    isActive ? 'bg-primary text-primary-foreground shadow-md' : 'text-text-secondary hover:text-text-primary hover:bg-surface-700'
                  }`}
                  title={desc}
                >
                  <Icon name={icon} size={16} color={isActive ? '#FFFFFF' : 'currentColor'} />
                  <span className="text-sm font-medium">{label}</span>
                  {isOperations && alertCount > 0 && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 bg-error rounded-full flex items-center justify-center">
                      <span className="text-xs font-bold text-error-foreground">{alertCount > 9 ? '9+' : alertCount}</span>
                    </div>
                  )}
                </Link>
                {isActive && (
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1 h-1 bg-accent rounded-full" />
                )}
              </div>
            );
          })}
        </nav>

        {/* کنترل‌های عمومی */}
        <div className="flex items-center space-x-3 md:space-x-6 rtl:space-x-reverse">
          {/* انتخاب بازه زمانی */}
          <div className="hidden lg:flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="Calendar" size={16} color="#A0AEC0" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {['1d:1 روز', '7d:7 روز', '30d:30 روز', '90d:90 روز'].map((opt) => {
                const [value, label] = opt.split(':');
                return (
                  <option key={value} value={value}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          {/* انتخاب ارز */}
          <div className="hidden lg:flex items-center space-x-2 rtl:space-x-reverse">
            <Icon name="DollarSign" size={16} color="#A0AEC0" />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {['IRR:ریال', 'USD:دلار', 'EUR:یورو'].map((opt) => {
                const [value, label] = opt.split(':');
                return (
                  <option key={value} value={value}>
                    {label}
                  </option>
                );
              })}
            </select>
          </div>

          {/* وضعیت بلادرنگ */}
          <div className="flex items-center space-x-2 md:space-x-3 rtl:space-x-reverse">
            <Button variant="ghost" onClick={() => setLastUpdate(new Date())} className="p-2" title="تازه‌سازی داده‌ها">
              <Icon name="RefreshCw" size={16} color="#A0AEC0" />
            </Button>
            <div className="flex items-center gap-4 md:gap-6 rtl:space-x-reverse">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-success animate-pulse-subtle' : 'bg-error'}`} />
              <div className="text-xs text-text-secondary font-data w-[70px] text-center">
                <div className="leading-tight min-h-[1.2em]">{formatTime(currentTime)}</div>
                <div className="text-text-muted leading-tight min-h-[1.2em]">{formatLastUpdate(lastUpdate)}</div>
              </div>
            </div>
          </div>

          {/* دکمه منوی موبایل */}
          <Button
            variant="ghost"
            className="xl:hidden p-2"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="باز کردن منو"
          >
            <Icon name="Menu" size={24} color="#A0AEC0" />
          </Button>
        </div>
      </div>

      {/* منوی موبایل */}
      {mobileMenuOpen && (
        <div className="xl:hidden fixed inset-0 z-50 bg-background bg-opacity-95 backdrop-blur-sm flex flex-col">
          <div className="flex items-center justify-between p-4 md:p-6 border-b border-border">
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <div className="w-8 h-8 bg-gradient-to-br from-primary to-accent rounded-lg flex items-center justify-center">
                <Icon name="Zap" size={20} color="#FFFFFF" />
              </div>
              <div>
                <h1 className="text-lg font-semibold text-text-primary">IgniteStack</h1>
                <span className="text-xs text-text-secondary">مرکز فرماندهی</span>
              </div>
            </div>
            <Button variant="ghost" className="p-2" onClick={() => setMobileMenuOpen(false)} aria-label="بستن منو">
              <Icon name="X" size={28} color="#A0AEC0" />
            </Button>
          </div>

          <nav className="flex-1 p-4 md:p-6 overflow-y-auto">
            <div className="space-y-4">
              {NAV_ITEMS.map(({ path, label, icon, desc }, index) => {
                const isActive = pathname === path;
                const isOperations = path === '/operations-command-center';

                return (
                  <Link
                    key={index}
                    to={path}
                    className={`flex items-center space-x-3 rtl:space-x-reverse p-4 rounded-lg transition-all duration-200 ${
                      isActive ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:text-text-primary hover:bg-surface-700'
                    }`}
                  >
                    <Icon name={icon} size={20} color={isActive ? '#FFFFFF' : 'currentColor'} />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{label}</div>
                      <div className="text-sm text-text-muted truncate">{desc}</div>
                    </div>
                    {isOperations && alertCount > 0 && (
                      <div className="w-6 h-6 bg-error rounded-full flex items-center justify-center">
                        <span className="text-xs font-bold text-error-foreground">{alertCount > 9 ? '9+' : alertCount}</span>
                      </div>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>

          {/* کنترل‌های موبایل */}
          <div className="p-4 md:p-6 border-t border-border space-y-4">
            {[
              { label: 'بازه زمانی', value: dateRange, onChange: setDateRange, options: ['1d:1 روز', '7d:7 روز', '30d:30 روز', '90d:90 روز'] },
              { label: 'ارز', value: currency, onChange: setCurrency, options: ['IRR:ریال', 'USD:دلار', 'EUR:یورو'] },
            ].map(({ label, value, onChange, options }, index) => (
              <div key={index} className="flex items-center justify-between">
                <span className="text-sm text-text-secondary">{label}</span>
                <select
                  value={value}
                  onChange={(e) => onChange(e.target.value)}
                  className="bg-surface-700 text-text-primary text-sm border border-border rounded-md px-3 py-2"
                >
                  {options.map((opt) => {
                    const [val, text] = opt.split(':');
                    return (
                      <option key={val} value={val}>
                        {text}
                      </option>
                    );
                  })}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;