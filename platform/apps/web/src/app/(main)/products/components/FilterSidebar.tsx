// مسیر: src/app/(main)/products/components/FilterSidebar.tsx

"use client";

import React, { useState, useEffect, useCallback } from 'react';
import FilterSection from './FilterSection';
import Button from '@/components/ui/Button';
import Icon from '@/components/AppIcon';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import api from '@/services/api';
import { AxiosError } from 'axios';
import type { FilterItem, ActiveFilters, ArrayFilterType, FilterData } from '@/types/filters';

interface SidebarContentProps {
  filterData: FilterData;
  filters: ActiveFilters;
  localMinPrice: number;
  localMaxPrice: number;
  handleSliderChange: (values: number | number[]) => void;
  handleSliderAfterChange: (values: number | number[]) => void;
  handleFilterToggle: (filterType: ArrayFilterType, item: FilterItem) => void;
  isLoading: boolean; // پراپ isLoading اضافه شد
}

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ActiveFilters;
  onFilterChange: (filterType: ArrayFilterType, newValues: FilterItem[]) => void;
  onClearFilters: () => void;
  onPriceRangeChange: (priceRange: { min: number | null; max: number | null }) => void; // نوع پراپ اصلاح شد
}

const SidebarContent: React.FC<SidebarContentProps> = ({
  filterData,
  filters,
  localMinPrice,
  localMaxPrice,
  handleSliderChange,
  handleSliderAfterChange,
  handleFilterToggle,
  isLoading, // پراپ isLoading دریافت شد
}) => {
  const sliderMin = filterData.priceRange?.min ?? 0;
  const sliderMax = Math.max(filterData.priceRange?.max ?? 10000000, sliderMin + 1);

  return (
    <>
      <FilterSection title="قیمت" isLoading={isLoading}>
        <div className="flex flex-col gap-4 px-2">
          <div className="flex justify-between items-center text-sm text-gray-800 dark:text-gray-200 font-medium">
            <span>{new Intl.NumberFormat('fa-IR').format(localMinPrice)} تومان</span>
            <span>{new Intl.NumberFormat('fa-IR').format(localMaxPrice)} تومان</span>
          </div>
          <Slider
            range
            min={sliderMin}
            max={sliderMax}
            value={[localMinPrice, localMaxPrice]}
            onChange={handleSliderChange}
            onAfterChange={handleSliderAfterChange}
            disabled={isLoading} // اسلایدر هم در حالت لودینگ غیرفعال شد
          />
        </div>
      </FilterSection>
      <FilterSection
        title="دسته‌بندی"
        isLoading={isLoading} // پراپ isLoading اضافه شد
        items={filterData.categories || []}
        filterType="categories"
        activeFilters={filters.categories || []}
        onFilterToggle={handleFilterToggle}
      />
      <FilterSection
        title="نوع مواد"
        isLoading={isLoading} // پراپ isLoading اضافه شد
        items={filterData.materials || []}
        filterType="materials"
        activeFilters={filters.materials || []}
        onFilterToggle={handleFilterToggle}
      />
      <FilterSection
        title="برند"
        isLoading={isLoading} // پراپ isLoading اضافه شد
        items={filterData.brands || []}
        filterType="brands"
        activeFilters={filters.brands || []}
        onFilterToggle={handleFilterToggle}
      />
    </>
  );
};

const FilterSidebar: React.FC<FilterSidebarProps> = ({ isOpen, onClose, filters, onFilterChange, onClearFilters, onPriceRangeChange }) => {
  const [filterData, setFilterData] = useState<FilterData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [localMinPrice, setLocalMinPrice] = useState<number>(filters.priceRange?.min ?? 0);
  const [localMaxPrice, setLocalMaxPrice] = useState<number>(filters.priceRange?.max ?? 10000000);

  useEffect(() => {
    const fetchFilterData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await api.post('/api/filters/metadata', { currentFilters: filters });
        const metadata = response.data;
        if (metadata.success && metadata.data) {
          setFilterData({
            categories: metadata.data.categories || [],
            brands: metadata.data.brands || [],
            materials: metadata.data.materials || [],
            priceRange: metadata.data.priceRange || { min: 0, max: 10000000 },
          });
          // Update local price range based on API data
          setLocalMinPrice(filters.priceRange?.min ?? metadata.data.priceRange?.min ?? 0);
          setLocalMaxPrice(filters.priceRange?.max ?? metadata.data.priceRange?.max ?? 10000000); // مقدار اولیه max اصلاح شد
        } else {
          throw new Error(metadata.message || 'API returned invalid data');
        }
      } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : 'خطا در دریافت فیلترها';
        console.error('Failed to fetch filter metadata:', {
          error: errorMessage,
          filtersSent: filters,
          response: (err as AxiosError).response ? (err as AxiosError).response!.data : null,
        });
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFilterData();
  }, [filters]);

  useEffect(() => {
    // Sync local price range when filters or filterData change
    setLocalMinPrice(filters.priceRange?.min ?? filterData?.priceRange?.min ?? 0);
    setLocalMaxPrice(filters.priceRange?.max ?? filterData?.priceRange?.max ?? 10000000); // مقدار اولیه max اصلاح شد
  }, [filters.priceRange, filterData]);

  const handleFilterToggle = useCallback(
    (filterType: ArrayFilterType, item: FilterItem) => {
      const currentValues = filters[filterType] || [];
      const newValues = currentValues.some((f: FilterItem) => f.id === item.id)
        ? currentValues.filter((f: FilterItem) => f.id !== item.id)
        : [...currentValues, item];
      onFilterChange(filterType, newValues);
    },
    [filters, onFilterChange]
  );

  const handleSliderChange = useCallback(
    (values: number | number[]) => {
      if (Array.isArray(values)) {
        const [min, max] = values;
        setLocalMinPrice(min);
        setLocalMaxPrice(max);
      }
    },
    []
  );

  const handleSliderAfterChange = useCallback(
    (values: number | number[]) => {
      if (Array.isArray(values)) {
        const [min, max] = values;
        onPriceRangeChange({ min, max });
      }
    },
    [onPriceRangeChange]
  );

  if (isLoading) {
    return (
      <div className="hidden lg:block w-72 p-4 space-y-4 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 animate-pulse">
        <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
        <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded"></div>
        <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
      </div>
    );
  }

  if (error || !filterData) {
    return (
      <div className="hidden lg:block w-72 p-4 text-red-500 dark:text-red-400 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-700">
        خطا در دریافت فیلترها: {error || 'داده‌های فیلتر دریافت نشد'}
      </div>
    );
  }

  return (
    <>
      {/* Desktop Sidebar - Always visible on large screens */}
      <aside className="hidden lg:flex flex-col sticky top-20 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm dark:shadow-gray-950/30 max-h-[calc(100vh-6rem)]">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">فیلترها</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
          <SidebarContent
            filterData={filterData}
            filters={filters}
            localMinPrice={localMinPrice}
            localMaxPrice={localMaxPrice}
            handleSliderChange={handleSliderChange}
            handleSliderAfterChange={handleSliderAfterChange}
            handleFilterToggle={handleFilterToggle}
            isLoading={isLoading} // پراپ isLoading به SidebarContent ارسال شد
          />
        </div>
        <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 sticky bottom-0 z-10">
          <Button variant="ghost" className="w-full" onClick={onClearFilters}>
            پاک کردن همه فیلترها
          </Button>
        </div>
      </aside>

      {/* Mobile Sidebar - Only visible when isOpen is true */}
      {isOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-[1000] lg:hidden" onClick={onClose} />
          <aside
            className="fixed top-0 right-0 h-full w-80 bg-white dark:bg-gray-800 shadow-lg transform transition-transform duration-300 z-[1100] flex flex-col lg:hidden translate-x-0"
          >
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h2 className="text-lg font-semibold">فیلترها</h2>
              <button
                onClick={onClose}
                className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
                aria-label="بستن فیلترها"
              >
                <Icon name="X" size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-6 custom-scrollbar">
              <SidebarContent
                filterData={filterData}
                filters={filters}
                localMinPrice={localMinPrice}
                localMaxPrice={localMaxPrice}
                handleSliderChange={handleSliderChange}
                handleSliderAfterChange={handleSliderAfterChange}
                handleFilterToggle={handleFilterToggle}
                isLoading={isLoading} // پراپ isLoading به SidebarContent ارسال شد
              />
            </div>
            <div className="p-4 border-t border-gray-200 dark:border-gray-700">
              <Button variant="ghost" className="w-full" onClick={onClearFilters}>
                پاک کردن همه فیلترها
              </Button>
            </div>
          </aside>
        </>
      )}
    </>
  );
};

export default React.memo(FilterSidebar);