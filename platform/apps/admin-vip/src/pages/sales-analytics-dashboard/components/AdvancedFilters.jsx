import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const AdvancedFilters = ({ onFiltersApply, onReset }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [filters, setFilters] = useState({
    dateFrom: '',
    dateTo: '',
    minOrderValue: '',
    maxOrderValue: '',
    productCategories: [],
    salesChannels: [],
    customerSegments: [],
    paymentMethods: [],
    shippingMethods: [],
    promotionCodes: '',
    salesReps: [],
    regions: []
  });

  const productCategories = [
    'الکترونیک', 'پوشاک', 'خانه و آشپزخانه', 'زیبایی و سلامت', 'ورزش و تفریح', 'کتاب و لوازم تحریر'
  ];

  const salesChannels = [
    'وب‌سایت', 'اپلیکیشن موبایل', 'شبکه‌های اجتماعی', 'بازارگاه‌ها', 'فروش حضوری', 'تلفنی'
  ];

  const customerSegments = [
    'مشتریان VIP', 'مشتریان وفادار', 'مشتریان جدید', 'مشتریان بازگشتی', 'مشتریان غیرفعال'
  ];

  const paymentMethods = [
    'کارت بانکی', 'پرداخت آنلاین', 'پرداخت در محل', 'اقساط', 'کیف پول الکترونیک'
  ];

  const shippingMethods = [
    'ارسال عادی', 'ارسال فوری', 'ارسال اکسپرس', 'تحویل در محل', 'تحویل از فروشگاه'
  ];

  const salesReps = [
    'احمد محمدی', 'فاطمه احمدی', 'علی رضایی', 'مریم کریمی', 'حسن موسوی'
  ];

  const regions = [
    'تهران', 'اصفهان', 'مشهد', 'شیراز', 'تبریز', 'کرج', 'اهواز', 'قم'
  ];

  const handleMultiSelectChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(item => item !== value)
        : [...prev[field], value]
    }));
  };

  const handleInputChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const applyFilters = () => {
    if (onFiltersApply) {
      onFiltersApply(filters);
    }
    setIsOpen(false);
  };

  const resetFilters = () => {
    const resetFilters = {
      dateFrom: '',
      dateTo: '',
      minOrderValue: '',
      maxOrderValue: '',
      productCategories: [],
      salesChannels: [],
      customerSegments: [],
      paymentMethods: [],
      shippingMethods: [],
      promotionCodes: '',
      salesReps: [],
      regions: []
    };
    setFilters(resetFilters);
    if (onReset) {
      onReset();
    }
  };

  const getActiveFiltersCount = () => {
    let count = 0;
    if (filters.dateFrom || filters.dateTo) count++;
    if (filters.minOrderValue || filters.maxOrderValue) count++;
    if (filters.promotionCodes) count++;
    count += filters.productCategories.length;
    count += filters.salesChannels.length;
    count += filters.customerSegments.length;
    count += filters.paymentMethods.length;
    count += filters.shippingMethods.length;
    count += filters.salesReps.length;
    count += filters.regions.length;
    return count;
  };

  const renderMultiSelect = (title, options, field, icon) => (
    <div className="space-y-3">
      <div className="flex items-center space-x-2 rtl:space-x-reverse">
        <Icon name={icon} size={16} color="var(--color-text-secondary)" />
        <label className="text-sm font-medium text-text-primary">{title}</label>
        {filters[field].length > 0 && (
          <span className="bg-primary text-primary-foreground text-xs px-2 py-1 rounded-full">
            {filters[field].length}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto scrollbar-hide">
        {options.map(option => (
          <label key={option} className="flex items-center space-x-2 rtl:space-x-reverse cursor-pointer hover:bg-surface-700 p-2 rounded-md transition-colors">
            <Input
              type="checkbox"
              checked={filters[field].includes(option)}
              onChange={() => handleMultiSelectChange(field, option)}
              className="w-4 h-4"
            />
            <span className="text-sm text-text-primary">{option}</span>
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative">
      <Button
        variant="outline"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 rtl:space-x-reverse"
      >
        <Icon name="SlidersHorizontal" size={16} />
        <span>فیلترهای پیشرفته</span>
        {getActiveFiltersCount() > 0 && (
          <span className="bg-accent text-accent-foreground text-xs px-2 py-1 rounded-full">
            {getActiveFiltersCount()}
          </span>
        )}
        <Icon name={isOpen ? 'ChevronUp' : 'ChevronDown'} size={16} />
      </Button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-surface border border-border rounded-lg shadow-lg z-50 p-6 max-h-96 overflow-y-auto scrollbar-hide">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Date Range */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Icon name="Calendar" size={16} color="var(--color-text-secondary)" />
                <label className="text-sm font-medium text-text-primary">بازه تاریخ</label>
              </div>
              <div className="space-y-2">
                <Input
                  type="date"
                  placeholder="از تاریخ"
                  value={filters.dateFrom}
                  onChange={(e) => handleInputChange('dateFrom', e.target.value)}
                  className="w-full"
                />
                <Input
                  type="date"
                  placeholder="تا تاریخ"
                  value={filters.dateTo}
                  onChange={(e) => handleInputChange('dateTo', e.target.value)}
                  className="w-full"
                />
              </div>
            </div>

            {/* Order Value Range */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Icon name="DollarSign" size={16} color="var(--color-text-secondary)" />
                <label className="text-sm font-medium text-text-primary">مبلغ سفارش</label>
              </div>
              <div className="space-y-2">
                <Input
                  type="number"
                  placeholder="حداقل مبلغ (تومان)"
                  value={filters.minOrderValue}
                  onChange={(e) => handleInputChange('minOrderValue', e.target.value)}
                  className="w-full"
                />
                <Input
                  type="number"
                  placeholder="حداکثر مبلغ (تومان)"
                  value={filters.maxOrderValue}
                  onChange={(e) => handleInputChange('maxOrderValue', e.target.value)}
                  className="w-full"
                />
              </div>
            </div>

            {/* Promotion Codes */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2 rtl:space-x-reverse">
                <Icon name="Tag" size={16} color="var(--color-text-secondary)" />
                <label className="text-sm font-medium text-text-primary">کد تخفیف</label>
              </div>
              <Input
                type="text"
                placeholder="کد تخفیف (جدا شده با کاما)"
                value={filters.promotionCodes}
                onChange={(e) => handleInputChange('promotionCodes', e.target.value)}
                className="w-full"
              />
            </div>

            {/* Product Categories */}
            {renderMultiSelect('دسته‌بندی محصولات', productCategories, 'productCategories', 'Package')}

            {/* Sales Channels */}
            {renderMultiSelect('کانال‌های فروش', salesChannels, 'salesChannels', 'Globe')}

            {/* Customer Segments */}
            {renderMultiSelect('بخش‌بندی مشتریان', customerSegments, 'customerSegments', 'Users')}

            {/* Payment Methods */}
            {renderMultiSelect('روش‌های پرداخت', paymentMethods, 'paymentMethods', 'CreditCard')}

            {/* Shipping Methods */}
            {renderMultiSelect('روش‌های ارسال', shippingMethods, 'shippingMethods', 'Truck')}

            {/* Sales Representatives */}
            {renderMultiSelect('نمایندگان فروش', salesReps, 'salesReps', 'UserCheck')}

            {/* Regions */}
            {renderMultiSelect('مناطق جغرافیایی', regions, 'regions', 'MapPin')}
          </div>

          <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
            <div className="text-sm text-text-secondary">
              {getActiveFiltersCount()} فیلتر فعال
            </div>
            <div className="flex items-center space-x-3 rtl:space-x-reverse">
              <Button
                variant="ghost"
                onClick={resetFilters}
                className="text-sm"
              >
                پاک کردن همه
              </Button>
              <Button
                variant="outline"
                onClick={() => setIsOpen(false)}
                className="text-sm"
              >
                انصراف
              </Button>
              <Button
                variant="primary"
                onClick={applyFilters}
                className="text-sm"
              >
                اعمال فیلترها
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdvancedFilters;