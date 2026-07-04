import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const FilterPanel = ({ onFiltersChange, activeFilters }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [localFilters, setLocalFilters] = useState(activeFilters || {
    dateRange: '30d',
    categories: [],
    channels: [],
    regions: [],
    segments: [],
    comparison: 'mom'
  });

  const categories = [
    { id: 'electronics', name: 'الکترونیک', count: 1250 },
    { id: 'clothing', name: 'پوشاک', count: 890 },
    { id: 'home', name: 'خانه و آشپزخانه', count: 650 },
    { id: 'beauty', name: 'زیبایی و سلامت', count: 420 },
    { id: 'sports', name: 'ورزش و تفریح', count: 380 }
  ];

  const channels = [
    { id: 'website', name: 'وب‌سایت', count: 2100 },
    { id: 'mobile', name: 'اپلیکیشن موبایل', count: 1800 },
    { id: 'social', name: 'شبکه‌های اجتماعی', count: 650 },
    { id: 'marketplace', name: 'بازارگاه‌ها', count: 540 }
  ];

  const regions = [
    { id: 'tehran', name: 'تهران', count: 1850 },
    { id: 'isfahan', name: 'اصفهان', count: 720 },
    { id: 'mashhad', name: 'مشهد', count: 680 },
    { id: 'shiraz', name: 'شیراز', count: 450 },
    { id: 'tabriz', name: 'تبریز', count: 390 }
  ];

  const segments = [
    { id: 'vip', name: 'مشتریان VIP', count: 180 },
    { id: 'loyal', name: 'مشتریان وفادار', count: 850 },
    { id: 'new', name: 'مشتریان جدید', count: 1200 },
    { id: 'returning', name: 'مشتریان بازگشتی', count: 950 }
  ];

  const handleFilterChange = (filterType, value, checked) => {
    const updatedFilters = { ...localFilters };
    
    if (filterType === 'dateRange' || filterType === 'comparison') {
      updatedFilters[filterType] = value;
    } else {
      if (checked) {
        updatedFilters[filterType] = [...updatedFilters[filterType], value];
      } else {
        updatedFilters[filterType] = updatedFilters[filterType].filter(item => item !== value);
      }
    }
    
    setLocalFilters(updatedFilters);
    if (onFiltersChange) {
      onFiltersChange(updatedFilters);
    }
  };

  const clearFilters = () => {
    const clearedFilters = {
      dateRange: '30d',
      categories: [],
      channels: [],
      regions: [],
      segments: [],
      comparison: 'mom'
    };
    setLocalFilters(clearedFilters);
    if (onFiltersChange) {
      onFiltersChange(clearedFilters);
    }
  };

  const getActiveFilterCount = () => {
    return localFilters.categories.length + 
           localFilters.channels.length + 
           localFilters.regions.length + 
           localFilters.segments.length;
  };

  const renderFilterSection = (title, items, filterType, icon) => (
    <div className="mb-5">
      <div className="flex items-center space-x-2 rtl:space-x-reverse mb-3">
        <Icon name={icon} size={16} className="text-text-secondary" />
        <h4 className="font-semibold text-text-primary text-sm">{title}</h4>
        {localFilters[filterType].length > 0 && (
          <span className="bg-accent text-accent-foreground text-xs font-semibold px-2 py-0.5 rounded-full">
            {localFilters[filterType].length}
          </span>
        )}
      </div>
      <div className="space-y-1.5 max-h-44 overflow-y-auto scrollbar-hide">
        {items.map(item => (
          <label key={item.id} className="flex items-center space-x-3 rtl:space-x-reverse cursor-pointer hover:bg-surface-50 dark:hover:bg-surface-700 p-2.5 rounded-lg transition-colors">
            <Input
              type="checkbox"
              checked={localFilters[filterType].includes(item.id)}
              onChange={(e) => handleFilterChange(filterType, item.id, e.target.checked)}
              className="w-4 h-4"
            />
            <div className="flex-1 flex items-center justify-between">
              <span className="text-sm font-medium text-text-primary">{item.name}</span>
              <span className="text-xs font-semibold text-text-secondary bg-surface-100 dark:bg-surface-700 px-2 py-0.5 rounded">{item.count}</span>
            </div>
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div className="bg-surface rounded-xl p-5 shadow-sm border border-slate-200 dark:border-slate-700 sticky top-20">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Icon name="Filter" size={20} className="text-primary" />
          <h3 className="font-bold text-text-primary text-base">فیلترها</h3>
          {getActiveFilterCount() > 0 && (
            <span className="bg-accent text-accent-foreground text-xs font-semibold px-2.5 py-1 rounded-full">
              {getActiveFilterCount()}
            </span>
          )}
        </div>
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Button
            variant="ghost"
            onClick={clearFilters}
            className="p-1.5 text-xs text-text-secondary hover:text-text-primary font-medium"
            disabled={getActiveFilterCount() === 0}
          >
            پاک کردن
          </Button>
          <Button
            variant="ghost"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1"
          >
            <Icon name={isExpanded ? 'ChevronUp' : 'ChevronDown'} size={18} className="text-text-secondary" />
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="space-y-5">
          {/* Date Range */}
          <div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-3">
              <Icon name="Calendar" size={16} className="text-text-secondary" />
              <h4 className="font-semibold text-text-primary text-sm">بازه زمانی</h4>
            </div>
            <select
              value={localFilters.dateRange}
              onChange={(e) => handleFilterChange('dateRange', e.target.value)}
              className="w-full bg-surface text-text-primary text-sm font-medium border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            >
              <option value="7d">7 روز گذشته</option>
              <option value="30d">30 روز گذشته</option>
              <option value="90d">90 روز گذشته</option>
              <option value="1y">1 سال گذشته</option>
              <option value="custom">بازه دلخواه</option>
            </select>
          </div>

          {/* Comparison Mode */}
          <div>
            <div className="flex items-center space-x-2 rtl:space-x-reverse mb-3">
              <Icon name="GitCompare" size={16} className="text-text-secondary" />
              <h4 className="font-semibold text-text-primary text-sm">مقایسه با</h4>
            </div>
            <select
              value={localFilters.comparison}
              onChange={(e) => handleFilterChange('comparison', e.target.value)}
              className="w-full bg-surface text-text-primary text-sm font-medium border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
            >
              <option value="mom">ماه قبل</option>
              <option value="yoy">سال قبل</option>
              <option value="custom">بازه دلخواه</option>
            </select>
          </div>

          {/* Categories */}
          {renderFilterSection('دسته‌بندی محصولات', categories, 'categories', 'Package')}

          {/* Sales Channels */}
          {renderFilterSection('کانال‌های فروش', channels, 'channels', 'Globe')}

          {/* Geographic Regions */}
          {renderFilterSection('مناطق جغرافیایی', regions, 'regions', 'MapPin')}

          {/* Customer Segments */}
          {renderFilterSection('بخش‌بندی مشتریان', segments, 'segments', 'Users')}

          {/* Quick Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  // Save current filters as bookmark
                }}
                className="text-xs font-semibold"
              >
                <Icon name="Bookmark" size={14} />
                ذخیره نما
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  // Export filtered data
                }}
                className="text-xs font-semibold"
              >
                <Icon name="Download" size={14} />
                خروجی
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FilterPanel;