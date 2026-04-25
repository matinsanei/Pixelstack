// src/app/(main)/products/components/FilterSidebar.tsx

"use client";

import React, { useState, useEffect, useCallback } from "react";
import FilterSection from "./FilterSection";
import Button from "@/shared/ui/Button";
import Icon from "@/shared/ui/AppIcon";
import Slider from "rc-slider";
// import 'rc-slider/assets/index.css';
import api from "@/services/api";
import { AxiosError } from "axios";
import type {
  FilterItem,
  ActiveFilters,
  ArrayFilterType,
  FilterData,
} from "@/shared/types/filters";

/**
 * =========================================================
 *  Filter Sidebar Component – Enterprise Edition
 *  Dark theme + refined Light theme
 *  Developed & maintained by PixelStack
 * =========================================================
 */

interface SidebarContentProps {
  filterData: FilterData;
  filters: ActiveFilters;
  localMinPrice: number;
  localMaxPrice: number;
  handleSliderChange: (values: number | number[]) => void;
  handleSliderAfterChange: (values: number | number[]) => void;
  handleFilterToggle: (filterType: ArrayFilterType, item: FilterItem) => void;
  isLoading: boolean;
}

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ActiveFilters;
  onFilterChange: (
    filterType: ArrayFilterType,
    newValues: FilterItem[]
  ) => void;
  onClearFilters: () => void;
  onPriceRangeChange: (priceRange: {
    min: number | null;
    max: number | null;
  }) => void;
}

const SidebarContent: React.FC<SidebarContentProps> = ({
  filterData,
  filters,
  localMinPrice,
  localMaxPrice,
  handleSliderChange,
  handleSliderAfterChange,
  handleFilterToggle,
  isLoading,
}) => {
  const sliderMin = filterData.priceRange?.min ?? 0;
  const sliderMax = Math.max(
    filterData.priceRange?.max ?? 10000000,
    sliderMin + 1
  );

  return (
    <>
      <FilterSection title="Price Range" isLoading={isLoading}>
        <div className="flex flex-col gap-4 px-2">
          <div className="flex justify-between items-center text-sm font-medium text-gray-600 dark:text-[#BDBDBD]">
            <span>{new Intl.NumberFormat("fa-IR").format(localMinPrice)} تومان</span>
            <span>{new Intl.NumberFormat("fa-IR").format(localMaxPrice)} تومان</span>
          </div>

          <Slider
            range
            min={sliderMin}
            max={sliderMax}
            value={[localMinPrice, localMaxPrice]}
            onChange={handleSliderChange}
            onAfterChange={handleSliderAfterChange}
            disabled={isLoading}
            className="enterprise-slider"
          />
        </div>
      </FilterSection>

      <FilterSection
        title="Categories"
        isLoading={isLoading}
        items={filterData.categories || []}
        filterType="categories"
        activeFilters={filters.categories || []}
        onFilterToggle={handleFilterToggle}
      />

      <FilterSection
        title="Material Type"
        isLoading={isLoading}
        items={filterData.materials || []}
        filterType="materials"
        activeFilters={filters.materials || []}
        onFilterToggle={handleFilterToggle}
      />

      <FilterSection
        title="Brand"
        isLoading={isLoading}
        items={filterData.brands || []}
        filterType="brands"
        activeFilters={filters.brands || []}
        onFilterToggle={handleFilterToggle}
      />
    </>
  );
};

const FilterSidebar: React.FC<FilterSidebarProps> = ({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onClearFilters,
  onPriceRangeChange,
}) => {
  const [filterData, setFilterData] = useState<FilterData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [localMinPrice, setLocalMinPrice] = useState<number>(
    filters.priceRange?.min ?? 0
  );
  const [localMaxPrice, setLocalMaxPrice] = useState<number>(
    filters.priceRange?.max ?? 10000000
  );

  // Fetch filter metadata
  useEffect(() => {
    const fetchFilterData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await api.post("/api/filters/metadata", {
          currentFilters: filters,
        });
        const metadata = response.data;
        if (metadata.success && metadata.data) {
          setFilterData({
            categories: metadata.data.categories || [],
            brands: metadata.data.brands || [],
            materials: metadata.data.materials || [],
            priceRange: metadata.data.priceRange || { min: 0, max: 10000000 },
          });
          setLocalMinPrice(
            filters.priceRange?.min ?? metadata.data.priceRange?.min ?? 0
          );
          setLocalMaxPrice(
            filters.priceRange?.max ?? metadata.data.priceRange?.max ?? 10000000
          );
        } else {
          throw new Error(metadata.message || "Invalid API response");
        }
      } catch (err: unknown) {
        const errorMessage =
          err instanceof Error ? err.message : "Failed to load filter metadata";
        console.error("Filter metadata request failed:", {
          error: errorMessage,
          filtersSent: filters,
        });
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };
    fetchFilterData();
  }, [filters]);

  // Sync local slider when filters or metadata change
  useEffect(() => {
    setLocalMinPrice(
      filters.priceRange?.min ?? filterData?.priceRange?.min ?? 0
    );
    setLocalMaxPrice(
      filters.priceRange?.max ?? filterData?.priceRange?.max ?? 10000000
    );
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

  const handleSliderChange = useCallback((values: number | number[]) => {
    if (Array.isArray(values)) {
      const [min, max] = values;
      setLocalMinPrice(min);
      setLocalMaxPrice(max);
    }
  }, []);

  const handleSliderAfterChange = useCallback(
    (values: number | number[]) => {
      if (Array.isArray(values)) {
        const [min, max] = values;
        onPriceRangeChange({ min, max });
      }
    },
    [onPriceRangeChange]
  );

  // Loading skeleton – supports both themes
  if (isLoading) {
    return (
      <div className="hidden lg:block w-72 p-4 space-y-4 rounded-2xl bg-gray-50 dark:bg-[#141419] border border-gray-200 dark:border-white/10 animate-pulse">
        <div className="h-6 bg-gray-200 dark:bg-white/10 rounded w-1/3" />
        <div className="h-24 bg-gray-200 dark:bg-white/10 rounded" />
        <div className="h-32 bg-gray-200 dark:bg-white/10 rounded" />
      </div>
    );
  }

  if (error || !filterData) {
    return (
      <div className="hidden lg:block w-72 p-4 text-red-600 dark:text-red-400 bg-gray-50 dark:bg-[#141419] rounded-2xl border border-gray-200 dark:border-white/10">
        Failed to load filters: {error || "No filter data available"}
      </div>
    );
  }

  return (
    <>
      {/* DESKTOP SIDEBAR – Full light & dark support */}
      <aside className="hidden lg:flex flex-col sticky top-20 bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 rounded-2xl shadow-lg dark:shadow-2xl dark:shadow-black/50 max-h-[calc(100vh-6rem)]">
        <div className="p-4 border-b border-gray-200 dark:border-white/10">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white bg-gradient-to-r dark:from-white dark:to-purple-300 dark:bg-clip-text dark:text-transparent">
            Filters
          </h2>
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
            isLoading={isLoading}
          />
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-white/10 bg-gray-50/80 dark:bg-[#141419]/90 backdrop-blur-sm sticky bottom-0 z-10">
          <Button
            variant="ghost"
            className="w-full text-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-500/10 border border-purple-200 dark:border-purple-400/30"
            onClick={onClearFilters}
          >
            Clear All Filters
          </Button>
        </div>
      </aside>

      {/* MOBILE SIDEBAR – Same dual‑theme */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm z-[1000] lg:hidden"
            onClick={onClose}
          />
          <aside className="fixed top-0 right-0 h-full w-80 bg-white dark:bg-[#141419]/95 backdrop-blur-xl shadow-2xl transform transition-transform duration-300 z-[1100] flex flex-col lg:hidden translate-x-0 border-l border-gray-200 dark:border-white/10">
            <div className="p-4 border-b border-gray-200 dark:border-white/10 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Filters
              </h2>
              <button
                onClick={onClose}
                className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                aria-label="Close filters"
              >
                <Icon name="X" size={20} className="text-gray-500 dark:text-gray-300" />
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
                isLoading={isLoading}
              />
            </div>

            <div className="p-4 border-t border-gray-200 dark:border-white/10">
              <Button
                variant="ghost"
                className="w-full text-purple-700 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-500/10 border border-purple-200 dark:border-purple-400/30"
                onClick={onClearFilters}
              >
                Clear All Filters
              </Button>
            </div>
          </aside>
        </>
      )}
    </>
  );
};

export default React.memo(FilterSidebar);