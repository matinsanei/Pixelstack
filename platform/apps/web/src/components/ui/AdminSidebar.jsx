import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import Button from './Button';

const AdminSidebar = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeSubmenu, setActiveSubmenu] = useState(null);
  const location = useLocation();
  const navigate = useNavigate();

  const menuItems = [
    {
      id: 'dashboard',
      name: 'داشبورد',
      icon: 'LayoutDashboard',
      path: '/admin-product-management',
      badge: null
    },
    {
      id: 'products',
      name: 'مدیریت محصولات',
      icon: 'Package',
      submenu: [
        { name: 'لیست محصولات', path: '/admin-product-management?tab=products', icon: 'List' },
        { name: 'افزودن محصول', path: '/admin-product-management?tab=add-product', icon: 'Plus' },
        { name: 'دسته‌بندی‌ها', path: '/admin-product-management?tab=categories', icon: 'Folder' },
        { name: 'موجودی انبار', path: '/admin-product-management?tab=inventory', icon: 'Package2' }
      ]
    },
    {
      id: 'orders',
      name: 'مدیریت سفارشات',
      icon: 'ShoppingCart',
      badge: '12',
      submenu: [
        { name: 'سفارشات جدید', path: '/admin-product-management?tab=new-orders', icon: 'Clock', badge: '5' },
        { name: 'در حال پردازش', path: '/admin-product-management?tab=processing', icon: 'Loader', badge: '3' },
        { name: 'ارسال شده', path: '/admin-product-management?tab=shipped', icon: 'Truck' },
        { name: 'تکمیل شده', path: '/admin-product-management?tab=completed', icon: 'CheckCircle' },
        { name: 'مرجوعی', path: '/admin-product-management?tab=returns', icon: 'RotateCcw', badge: '2' }
      ]
    },
    {
      id: 'customers',
      name: 'مشتریان',
      icon: 'Users',
      submenu: [
        { name: 'لیست مشتریان', path: '/admin-product-management?tab=customers', icon: 'UserCheck' },
        { name: 'مشتریان VIP', path: '/admin-product-management?tab=vip-customers', icon: 'Crown' },
        { name: 'پیام‌ها و نظرات', path: '/admin-product-management?tab=messages', icon: 'MessageSquare', badge: '8' }
      ]
    },
    {
      id: 'analytics',
      name: 'گزارشات و آمار',
      icon: 'BarChart3',
      submenu: [
        { name: 'فروش', path: '/admin-product-management?tab=sales-report', icon: 'TrendingUp' },
        { name: 'محصولات پرفروش', path: '/admin-product-management?tab=bestsellers', icon: 'Award' },
        { name: 'ترافیک سایت', path: '/admin-product-management?tab=traffic', icon: 'Activity' },
        { name: 'گزارش مالی', path: '/admin-product-management?tab=financial', icon: 'DollarSign' }
      ]
    },
    {
      id: 'marketing',
      name: 'بازاریابی',
      icon: 'Megaphone',
      submenu: [
        { name: 'کدهای تخفیف', path: '/admin-product-management?tab=discounts', icon: 'Percent' },
        { name: 'کمپین‌ها', path: '/admin-product-management?tab=campaigns', icon: 'Target' },
        { name: 'ایمیل مارکتینگ', path: '/admin-product-management?tab=email-marketing', icon: 'Mail' }
      ]
    },
    {
      id: 'settings',
      name: 'تنظیمات',
      icon: 'Settings',
      submenu: [
        { name: 'تنظیمات عمومی', path: '/admin-product-management?tab=general-settings', icon: 'Sliders' },
        { name: 'روش‌های پرداخت', path: '/admin-product-management?tab=payment-methods', icon: 'CreditCard' },
        { name: 'حمل و نقل', path: '/admin-product-management?tab=shipping', icon: 'Truck' },
        { name: 'مدیریت کاربران', path: '/admin-product-management?tab=user-management', icon: 'UserCog' }
      ]
    }
  ];

  const quickActions = [
    { name: 'افزودن محصول سریع', icon: 'Plus', action: () => navigate('/admin-product-management?tab=add-product') },
    { name: 'مشاهده سفارشات جدید', icon: 'Bell', action: () => navigate('/admin-product-management?tab=new-orders'), badge: '5' },
    { name: 'گزارش فروش امروز', icon: 'TrendingUp', action: () => navigate('/admin-product-management?tab=daily-sales') }
  ];

  const handleMenuClick = (item) => {
    if (item.submenu) {
      setActiveSubmenu(activeSubmenu === item.id ? null : item.id);
    } else {
      navigate(item.path);
      setActiveSubmenu(null);
    }
  };

  const handleSubmenuClick = (path) => {
    navigate(path);
  };

  const isActiveItem = (path) => {
    if (!path) return false;
    const currentPath = location.pathname + location.search;
    return currentPath.includes(path) || location.search.includes(path.split('?')[1]);
  };

  const isActiveParent = (item) => {
    if (item.submenu) {
      return item.submenu.some(subItem => isActiveItem(subItem.path));
    }
    return isActiveItem(item.path);
  };

  const toggleSidebar = () => {
    setIsCollapsed(!isCollapsed);
  };

  return (
    <aside className={`fixed right-0 top-16 h-[calc(100vh-4rem)] bg-surface border-l border-border shadow-elevation-2 transition-all duration-300 z-40 ${
      isCollapsed ? 'w-16' : 'w-64'
    }`}>
      <div className="flex flex-col h-full">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          {!isCollapsed && (
            <h2 className="text-lg font-semibold text-text-primary">پنل مدیریت</h2>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            iconName={isCollapsed ? "ChevronLeft" : "ChevronRight"}
            className="text-secondary-600 hover:text-primary-700"
          />
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 overflow-y-auto py-4">
          <div className="space-y-1 px-3">
            {menuItems.map((item) => (
              <div key={item.id}>
                <button
                  onClick={() => handleMenuClick(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                    isActiveParent(item)
                      ? 'bg-primary-50 text-primary-700 border-l-2 border-primary-600' :'text-secondary-700 hover:bg-secondary-50 hover:text-primary-700'
                  }`}
                >
                  <Icon name={item.icon} size={20} />
                  {!isCollapsed && (
                    <>
                      <span className="flex-1 text-right">{item.name}</span>
                      {item.badge && (
                        <span className="bg-accent text-white text-xs font-medium px-2 py-0.5 rounded-full">
                          {item.badge}
                        </span>
                      )}
                      {item.submenu && (
                        <Icon 
                          name="ChevronDown" 
                          size={16} 
                          className={`transition-transform duration-200 ${
                            activeSubmenu === item.id ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </>
                  )}
                </button>

                {/* Submenu */}
                {item.submenu && activeSubmenu === item.id && !isCollapsed && (
                  <div className="mt-1 space-y-1 pr-6 animate-slide-up">
                    {item.submenu.map((subItem, index) => (
                      <button
                        key={index}
                        onClick={() => handleSubmenuClick(subItem.path)}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors duration-200 ${
                          isActiveItem(subItem.path)
                            ? 'bg-primary-100 text-primary-800 font-medium' :'text-secondary-600 hover:bg-secondary-50 hover:text-primary-700'
                        }`}
                      >
                        <Icon name={subItem.icon} size={16} />
                        <span className="flex-1 text-right">{subItem.name}</span>
                        {subItem.badge && (
                          <span className="bg-error text-white text-xs font-medium px-1.5 py-0.5 rounded-full">
                            {subItem.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </nav>

        {/* Quick Actions */}
        {!isCollapsed && (
          <div className="border-t border-border p-4">
            <h3 className="text-xs font-semibold text-secondary-500 uppercase tracking-wider mb-3">
              اقدامات سریع
            </h3>
            <div className="space-y-2">
              {quickActions.map((action, index) => (
                <button
                  key={index}
                  onClick={action.action}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-secondary-700 hover:bg-accent-50 hover:text-accent-700 transition-colors duration-200"
                >
                  <Icon name={action.icon} size={16} />
                  <span className="flex-1 text-right">{action.name}</span>
                  {action.badge && (
                    <span className="bg-accent text-white text-xs font-medium px-1.5 py-0.5 rounded-full">
                      {action.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Collapsed Quick Actions */}
        {isCollapsed && (
          <div className="border-t border-border p-2">
            {quickActions.slice(0, 2).map((action, index) => (
              <button
                key={index}
                onClick={action.action}
                className="w-full flex items-center justify-center p-2 rounded-md text-secondary-700 hover:bg-accent-50 hover:text-accent-700 transition-colors duration-200 relative"
                title={action.name}
              >
                <Icon name={action.icon} size={18} />
                {action.badge && (
                  <span className="absolute -top-1 -left-1 bg-accent text-white text-xs font-medium w-5 h-5 rounded-full flex items-center justify-center">
                    {action.badge}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tooltip for collapsed items */}
      {isCollapsed && (
        <div className="absolute left-full top-0 ml-2 opacity-0 pointer-events-none">
          {/* Tooltips would be rendered here dynamically */}
        </div>
      )}
    </aside>
  );
};

export default AdminSidebar;