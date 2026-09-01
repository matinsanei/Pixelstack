"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useLocale, useTranslations } from 'next-intl';
import FilterSection from "./FilterSection";
import CategoryTree from "./CategoryTree";
import Icon from "@/shared/ui/AppIcon";
import Slider from "rc-slider";
import api from "@/services/api";
import { formatMoney } from "@/lib/format-money";
import { CURRENCY } from "@/config/currency";
import type {
  FilterItem,
  ActiveFilters,
  ArrayFilterType,
  FilterData,
} from "@/shared/types/filters";

import "rc-slider/assets/index.css";

interface SidebarContentProps {
  filterData: FilterData;
  filters: ActiveFilters;
  localMinPrice: number;
  localMaxPrice: number;
  handleSliderChange: (values: number | number[]) => void;
  handleSliderAfterChange: (values: number | number[]) => void;
  handleFilterToggle: (filterType: ArrayFilterType, item: FilterItem, groupKey?: string) => void;
  isLoading: boolean;
  onCategoryNavigate?: (item: FilterItem) => void;
}

interface FilterSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ActiveFilters;
  onFilterChange: (
    filterType: ArrayFilterType,
    newValues: FilterItem[]
  ) => void;
  onAttributesChange: (groupKey: string, newValues: FilterItem[]) => void;
  onClearFilters: () => void;
  onPriceRangeChange: (priceRange: {
    min: number | null;
    max: number | null;
  }) => void;
  initialData?: FilterData | null;
  onCategoryNavigate?: (item: FilterItem) => void;
}

// ---------------------------------------------------------------------------
// Module-level cache + single-flight + persistent cache for /api/filters/metadata.
// - Memory cache (filterDataCache) → instant within session (no network on re-mount)
// - localStorage cache (1h TTL) → survives reload / navigation, avoids request on every /products open
// - Retry with exponential backoff (3 tries) → transient 5xx / rate-limit doesn't show hard error
// - Lazy: desktop sidebar is always visible, mobile defers until drawer opens (via isOpen check in effect)
// ---------------------------------------------------------------------------
let filterDataCache: FilterData | null = null;
let filterDataPromise: Promise<FilterData | null> | null = null;

const FILTER_CACHE_KEY = "pixelstack_filter_metadata_v1";
const FILTER_CACHE_TTL = 60 * 60 * 1000; // 1h — metadata is static per channel

function getLocalFilterCache(): FilterData | null {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(FILTER_CACHE_KEY) : null;
    if (!raw) return null;
    const { data, timestamp } = JSON.parse(raw);
    if (Date.now() - timestamp < FILTER_CACHE_TTL && data) return data as FilterData;
    localStorage.removeItem(FILTER_CACHE_KEY);
  } catch {}
  return null;
}

function setLocalFilterCache(data: FilterData) {
  try {
    localStorage.setItem(FILTER_CACHE_KEY, JSON.stringify({ data, timestamp: Date.now() }));
  } catch {}
}

async function fetchWithRetry<T>(fn: () => Promise<T>, retries = 3, delay = 800): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (retries <= 0) throw e;
    await new Promise((r) => setTimeout(r, delay));
    return fetchWithRetry(fn, retries - 1, delay * 2);
  }
}

async function loadFilterMetadata(categoryIds: string[] = []): Promise<FilterData | null> {
  // For filtered attributes (category-specific), bypass cache and fetch fresh
  const isFiltered = categoryIds.length > 0;
  if (!isFiltered) {
    if (filterDataCache) return filterDataCache;
    const localHit = getLocalFilterCache();
    if (localHit) {
      filterDataCache = localHit;
      return localHit;
    }
  }
  if (isFiltered) {
    // Filtered attributes: fetch fresh, don't use global cache
    const data = await fetchWithRetry(async () => {
      const response = await api.post("/api/filters/metadata", {
        currentFilters: { categories: categoryIds },
      });
      const metadata = response.data;
      if (!metadata?.success || !metadata?.data) {
        throw new Error(metadata?.message || "invalidApiResponse");
      }
      return {
        categories: metadata.data.categories || [],
        brands: [],
        materials: [],
        attributes: metadata.data.attributes || [],
        priceRange: metadata.data.priceRange || { min: 0, max: 10000000 },
      } as FilterData;
    }, 3, 800);
    return data;
  }
  if (!filterDataPromise) {
    filterDataPromise = fetchWithRetry(async () => {
      const response = await api.post("/api/filters/metadata", {
        currentFilters: { categories: categoryIds },
      });
      const metadata = response.data;
      if (!metadata?.success || !metadata?.data) {
        throw new Error(metadata?.message || "invalidApiResponse");
      }
      const data: FilterData = {
        categories: metadata.data.categories || [],
        brands: [],
        materials: [],
        attributes: metadata.data.attributes || [],
        priceRange: metadata.data.priceRange || {
          min: 0,
          max: 10000000,
        },
      };
      filterDataCache = data;
      setLocalFilterCache(data);
      return data;
    }, 3, 800).finally(() => {
      filterDataPromise = null;
    });
  }
  return filterDataPromise;
}

const SidebarContent: React.FC<SidebarContentProps> = React.memo(
  ({
    filterData,
    filters,
    localMinPrice,
    localMaxPrice,
    handleSliderChange,
    handleSliderAfterChange,
    handleFilterToggle,
    isLoading,
    onCategoryNavigate,
  }) => {
    const t = useTranslations('common');
    const locale = useLocale();
    const [priceOpen, setPriceOpen] = useState(true);
    const sliderMin = filterData.priceRange?.min ?? 0;
    const sliderMax = Math.max(
      filterData.priceRange?.max ?? 10000000,
      sliderMin + 1
    );

    const [isSearchExpanded, setIsSearchExpanded] = useState(false);
    const [filterSearch, setFilterSearch] = useState("");

    const filteredCategories = React.useMemo(() => {
      if (!filterSearch.trim()) return filterData.categories || [];
      const q = filterSearch.toLowerCase();
      return (filterData.categories || []).filter((c) => c.name.toLowerCase().includes(q) || (c.slug ?? "").toLowerCase().includes(q));
    }, [filterData.categories, filterSearch]);

    const filteredAttributes = React.useMemo(() => {
      if (!filterSearch.trim()) return filterData.attributes || [];
      const q = filterSearch.toLowerCase();
      return (filterData.attributes || [])
        .map((group) => {
          if (group.label.toLowerCase().includes(q) || group.key.toLowerCase().includes(q)) return group;
          const vals = group.values.filter((v) => v.value.toLowerCase().includes(q));
          return vals.length ? { ...group, values: vals } : null;
        })
        .filter(Boolean) as typeof filterData.attributes;
    }, [filterData.attributes, filterSearch]);

    const showAttributes = (filters.categories && filters.categories.length > 0) || filterSearch.trim().length > 0;

    const searchContainerRef = React.useRef<HTMLDivElement>(null);
    React.useEffect(() => {
      if (!isSearchExpanded) return;
      const handleClickOutside = (e: MouseEvent) => {
        if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
          setIsSearchExpanded(false);
        }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isSearchExpanded]);

    return (
      <div className="space-y-4">
        {/* Search in filters — exactly above price range, morphing card animation */}
        <div ref={searchContainerRef} className="relative h-10">
          {/* Collapsed pill — triggers expand */}
          <button
            onClick={() => setIsSearchExpanded(true)}
            style={{ outline: "none", boxShadow: "none" } as React.CSSProperties}
            className={`absolute inset-0 flex items-center justify-center gap-2 bg-gray-100 dark:bg-white/[0.06] border border-gray-200 dark:border-white/[0.06] rounded-full shadow-sm transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isSearchExpanded ? "opacity-0 scale-90 translate-y-4 pointer-events-none" : "opacity-100 scale-100 translate-y-0"
            }`}
            aria-label={t('searchCategories')}
          >
            <Icon name="Search" size={14} className="text-gray-500 dark:text-gray-400" />
            <span className="text-xs font-medium text-gray-600 dark:text-gray-300">{t('searchCategories')}</span>
          </button>

          {/* Expanded input card — morphs from circle (100% radius, transparent, from below) to input */}
          <div
            className={`absolute inset-0 flex items-center gap-2 bg-white dark:bg-[#1e1e23] border border-purple-200 dark:border-purple-500/20 rounded-xl shadow-lg px-3 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              isSearchExpanded ? "opacity-100 scale-100 translate-y-0 rounded-xl" : "opacity-0 scale-75 translate-y-8 rounded-full pointer-events-none"
            }`}
            style={{ borderRadius: isSearchExpanded ? "12px" : "9999px", outline: "none", boxShadow: isSearchExpanded ? "0 8px 24px rgba(0,0,0,0.08)" : "none" } as React.CSSProperties}
          >
            <Icon name="Search" size={14} className="text-purple-500 dark:text-purple-400 shrink-0" />
            <input
              autoFocus={isSearchExpanded}
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder={t('searchCategories')}
              style={{ outline: "none", boxShadow: "none", border: "none" } as React.CSSProperties}
              className="flex-1 bg-transparent outline-none border-0 ring-0 focus:outline-none focus:ring-0 focus:border-0 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
            />
          </div>
        </div>

        <FilterSection title={t('priceRange')} isLoading={isLoading} icon="Wallet">
          <button
            onClick={() => setPriceOpen(!priceOpen)}
            className="w-full flex items-center justify-between text-[13px] font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors py-1.5 px-2.5 rounded-lg hover:bg-gray-50 dark:hover:bg-white/[0.03]"
          >
            <span className="truncate">
              {formatMoney(localMinPrice, CURRENCY.sourceCode, locale)} — {formatMoney(localMaxPrice, CURRENCY.sourceCode, locale)}
            </span>
            <Icon
              name={priceOpen ? "ChevronUp" : "ChevronDown"}
              size={14}
              className="text-gray-400 dark:text-gray-500 shrink-0 ml-2"
            />
          </button>
          {priceOpen && (
            <div className="mt-2">
              <div className="px-1">
                <Slider
                  range
                  reverse={locale === "fa" || locale?.startsWith("fa")}
                  min={sliderMin}
                  max={sliderMax}
                  value={[localMinPrice, localMaxPrice]}
                  onChange={handleSliderChange}
                  onAfterChange={handleSliderAfterChange}
                  disabled={isLoading}
                  trackStyle={[{ backgroundColor: "#9333ea", height: 3 }]}
                  handleStyle={[
                    {
                      borderColor: "#9333ea",
                      backgroundColor: "#fff",
                      boxShadow: "0 1px 6px rgba(147,51,234,0.3)",
                      width: 18,
                      height: 18,
                      marginTop: -7,
                      border: "2px solid #9333ea",
                    },
                    {
                      borderColor: "#9333ea",
                      backgroundColor: "#fff",
                      boxShadow: "0 1px 6px rgba(147,51,234,0.3)",
                      width: 18,
                      height: 18,
                      marginTop: -7,
                      border: "2px solid #9333ea",
                    },
                  ]}
                  railStyle={{
                    backgroundColor: "rgba(147,51,234,0.1)",
                    height: 3,
                  }}
                />
              </div>
              <div className="flex justify-between items-center mt-3">
                <div className="bg-gray-50 dark:bg-white/[0.04] rounded-lg px-3 py-1.5 border border-gray-100 dark:border-white/[0.06]">
                  <span className="text-[11px] text-gray-400 dark:text-gray-500 block leading-none mb-0.5">{t('min')}</span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-white">
                    {formatMoney(localMinPrice, CURRENCY.sourceCode, locale)}
                  </span>
                </div>
                <span className="text-[10px] text-gray-300 dark:text-gray-600">—</span>
                <div className="bg-gray-50 dark:bg-white/[0.04] rounded-lg px-3 py-1.5 border border-gray-100 dark:border-white/[0.06]">
                  <span className="text-[11px] text-gray-400 dark:text-gray-500 block leading-none mb-0.5">{t('max')}</span>
                  <span className="text-xs font-semibold text-gray-900 dark:text-white">
                    {formatMoney(localMaxPrice, CURRENCY.sourceCode, locale)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </FilterSection>

        <CategoryTree
          title={t('categories')}
          isLoading={isLoading}
          items={filteredCategories}
          activeFilters={filters.categories || []}
          onFilterToggle={handleFilterToggle}
          onCategoryNavigate={onCategoryNavigate}
        />

        {/* Fully dynamic attribute facet sections (brand, material, features, ...) */}
        {/* Hidden on generic /products (no category selected) — shown only when a category is active or search is active */}
        {showAttributes &&
          filteredAttributes.map((group) => (
            <FilterSection
              key={group.key}
              title={group.label}
              isLoading={isLoading}
              items={(group.values || []).map((v) => ({
                id: v.value,
                name: v.value,
                count: v.count,
              }))}
              filterType="attributes"
              groupKey={group.key}
              activeFilters={filters.attributes?.[group.key] || []}
              onFilterToggle={handleFilterToggle}
            />
          ))}
      </div>
    );
  }
);

const FilterSidebar: React.FC<FilterSidebarProps> = ({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onAttributesChange,
  onClearFilters,
  onPriceRangeChange,
  initialData,
  onCategoryNavigate,
}) => {
  const t = useTranslations('common');
  const [filterData, setFilterData] = useState<FilterData | null>(initialData ?? null);
  const [isLoading, setIsLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);

  const [localMinPrice, setLocalMinPrice] = useState<number>(
    filters.priceRange?.min ?? 0
  );
  const [localMaxPrice, setLocalMaxPrice] = useState<number>(
    filters.priceRange?.max ?? 10000000
  );

  // Sync server `use cache` data to client caches
  useEffect(() => {
    if (initialData && !filterDataCache) {
      filterDataCache = initialData;
      setLocalFilterCache(initialData);
      setFilterData(initialData);
      setIsLoading(false);
    }
  }, [initialData]);

  useEffect(() => {
    if (filterData) return;
    // Lazy: avoid request on every /products hit when filters not used — desktop fetches immediately, mobile defers until drawer opens
    const isDesktop = typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches;
    if (!isDesktop && !isOpen) return;
    let cancelled = false;
    const fetchFilterData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await loadFilterMetadata();
        if (!cancelled && data) {
          setFilterData(data);
          if (!filters.priceRange) {
            setLocalMinPrice(data.priceRange?.min ?? 0);
            setLocalMaxPrice(data.priceRange?.max ?? 10000000);
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(
            err instanceof Error && err.message !== "invalidApiResponse"
              ? err.message
              : t('failedLoadFilterMetadata')
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    fetchFilterData();
    return () => {
      cancelled = true;
    };
  }, [isOpen, filterData]);

  // Refetch attributes when category changes (so تعداد خانه only shows for relevant category)
  useEffect(() => {
    if (!filterData) return;
    const cats = filters.categories || [];
    // Only refetch if we have a category selected; otherwise keep the global cache
    if (cats.length === 0) return;
    let cancelled = false;
    const catIds = cats.map((c) => c.id);
    loadFilterMetadata(catIds).then((data) => {
      if (!cancelled && data) {
        setFilterData(data);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filters.categories?.map((c) => c.id))]);

  useEffect(() => {
    setLocalMinPrice(
      filters.priceRange?.min ?? filterData?.priceRange?.min ?? 0
    );
    setLocalMaxPrice(
      filters.priceRange?.max ?? filterData?.priceRange?.max ?? 10000000
    );
  }, [filters.priceRange, filterData]);

  const handleFilterToggle = useCallback(
    (filterType: ArrayFilterType, item: FilterItem, groupKey?: string) => {
      if (filterType === "attributes" && groupKey) {
        const currentValues = filters.attributes?.[groupKey] || [];
        const newValues = currentValues.some((f) => f.id === item.id)
          ? currentValues.filter((f) => f.id !== item.id)
          : [...currentValues, item];
        onAttributesChange(groupKey, newValues);
        return;
      }
      // Categories: single-select (enterprise) — no multi at once
      if (filterType === "categories") {
        const isActive = (filters.categories || []).some((f) => f.id === item.id);
        const newValues = isActive ? [] : [item];
        onFilterChange(filterType, newValues);
        return;
      }
      const currentList = filters[filterType];
      const currentValues = Array.isArray(currentList) ? currentList : [];
      const newValues = currentValues.some((f) => f.id === item.id)
        ? currentValues.filter((f) => f.id !== item.id)
        : [...currentValues, item];
      onFilterChange(filterType, newValues);
    },
    [filters, onFilterChange, onAttributesChange]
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

  const activeCount = (filters.categories?.length || 0) + (filters.priceRange?.min != null || filters.priceRange?.max != null ? 1 : 0) + Object.values(filters.attributes || {}).reduce((acc: number, arr: any) => acc + (Array.isArray(arr) ? arr.length : 0), 0);
  const hasActive = activeCount > 0;

  // Auto-retry on error with skeleton visible — must be before early returns (Rules of Hooks)
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => {
      setError(null);
      setIsLoading(true);
      filterDataPromise = null;
      loadFilterMetadata()
        .then((data) => {
          if (data) setFilterData(data);
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    }, 2000);
    return () => clearTimeout(timer);
  }, [error]);

  if (isLoading) {
    return (
      <div className="p-4 space-y-4 rounded-2xl bg-white dark:bg-[#16161a] border border-gray-200/70 dark:border-white/[0.06] shadow-[0_8px_30px_-6px_rgba(0,0,0,0.06)] dark:shadow-black/5">
        <div className="h-4 bg-gray-200 dark:bg-white/[0.06] rounded w-1/3 animate-pulse" />
        <div className="h-16 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-24 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-20 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !filterData) {
    return (
      <div className="p-4 space-y-4 rounded-2xl bg-white dark:bg-[#16161a] border border-gray-200/70 dark:border-white/[0.06] shadow-[0_8px_30px_-6px_rgba(0,0,0,0.06)] dark:shadow-black/5">
        <div className="h-4 bg-gray-200 dark:bg-white/[0.06] rounded w-1/3 animate-pulse" />
        <div className="h-16 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="h-24 bg-gray-200 dark:bg-white/[0.06] rounded-xl animate-pulse" />
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-red-500 dark:text-red-400">{t('failedLoadFilters')}</span>
          <button
            onClick={() => {
              setError(null);
              setIsLoading(true);
              filterDataPromise = null;
              loadFilterMetadata()
                .then((data) => {
                  if (data) setFilterData(data);
                })
                .catch(() => {})
                .finally(() => setIsLoading(false));
            }}
            className="text-xs font-medium text-purple-600 dark:text-purple-400 hover:underline"
          >
            {t('retry')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex flex-col bg-white dark:bg-[#16161a] border border-gray-200/70 dark:border-white/[0.06] shadow-[0_8px_30px_-6px_rgba(0,0,0,0.06)] dark:shadow-black/5 rounded-2xl max-h-[calc(100vh-8rem)] overflow-y-auto">
        <div className="p-4 pb-3 border-b border-gray-100 dark:border-white/[0.04] sticky top-0 bg-white/90 dark:bg-[#16161a]/90 backdrop-blur-sm z-10 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-sm shadow-purple-200 dark:shadow-purple-900/20">
              <Icon name="Sliders" size={14} className="text-white" />
            </div>
            {t('filters')}
          </h2>
          {hasActive && (
            <button
              onClick={onClearFilters}
              className="text-xs font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 px-2.5 py-1 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-colors"
            >
              {t('clearAllFilters')}
            </button>
          )}
        </div>

        <div className="p-4">
          <SidebarContent
            filterData={filterData}
            filters={filters}
            localMinPrice={localMinPrice}
            localMaxPrice={localMaxPrice}
            handleSliderChange={handleSliderChange}
            handleSliderAfterChange={handleSliderAfterChange}
            handleFilterToggle={handleFilterToggle}
            onCategoryNavigate={onCategoryNavigate}
            isLoading={false}
          />
        </div>

        {hasActive && (
          <div className="p-4 pt-3 border-t border-gray-100 dark:border-white/[0.04] bg-gray-50/80 dark:bg-[#16161a]/50">
            <button
              onClick={onClearFilters}
              className="w-full text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2.5 rounded-xl border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/5 hover:border-gray-300 dark:hover:border-white/10 transition-all duration-200"
            >
              {t('clearAllFilters')}
            </button>
          </div>
        )}
      </aside>

      {/* MOBILE SIDEBAR */}
      <>
        <div
          className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-[105] lg:hidden transition-all duration-300 will-change-[opacity] ${
            isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
          onClick={onClose}
        />
        <aside
          className={`fixed top-0 right-0 h-full w-[85vw] max-w-[340px] bg-white dark:bg-[#16161a] shadow-2xl z-[105] flex flex-col lg:hidden border-l border-gray-200/70 dark:border-white/[0.06] will-change-[transform] transition-[transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isOpen ? "translate-x-0" : "translate-x-full"
          }`}
          style={{ pointerEvents: isOpen ? "auto" : "none" }}
        >
          <div className="p-4 pb-3 border-b border-gray-100 dark:border-white/[0.04] flex items-center justify-between shrink-0 gap-2">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center shadow-sm shadow-purple-200 dark:shadow-purple-900/20">
                <Icon name="Sliders" size={14} className="text-white" />
              </div>
              {t('filters')}
            </h2>
            <div className="flex items-center gap-2">
              {hasActive && (
                <button
                  onClick={onClearFilters}
                  className="text-xs font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 px-2.5 py-1 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-500/10 transition-colors"
                >
                  {t('clearAllFilters')}
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                aria-label={t('closeFilters')}
              >
                <Icon name="X" size={18} className="text-gray-400 dark:text-gray-500" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <SidebarContent
              filterData={filterData}
              filters={filters}
              localMinPrice={localMinPrice}
              localMaxPrice={localMaxPrice}
              handleSliderChange={handleSliderChange}
              handleSliderAfterChange={handleSliderAfterChange}
              handleFilterToggle={handleFilterToggle}
              onCategoryNavigate={onCategoryNavigate}
              isLoading={false}
            />
          </div>

          {hasActive && (
            <div className="p-4 pt-3 border-t border-gray-100 dark:border-white/[0.04] shrink-0">
              <button
                onClick={onClearFilters}
                className="w-full text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white py-2.5 rounded-xl border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                {t('clearAllFilters')}
              </button>
            </div>
          )}
        </aside>
      </>
    </>
  );
};

export default React.memo(FilterSidebar);
