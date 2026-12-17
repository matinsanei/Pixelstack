import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAccessToken } from 'services/authStore';
import {
  Search, Package, AlertTriangle, Clock, RefreshCw, ChevronLeft, ChevronRight,
  ArrowUpDown, Warehouse, Banknote, TrendingDown, X, Eye, Layers, Timer, Filter,
  AlertCircle, CheckCircle, Boxes, Download, Printer, Calculator, FileSpreadsheet,
  Hash, Tag, Calendar, ListOrdered, BarChart3, ExternalLink,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

// Build Saleor Dashboard product URL — Saleor expects base64 global ID (e.g. UHJvZHVjdDoxMjM=)
const getSaleorProductUrl = (productId) => {
  if (!productId) return null;
  const enc = encodeURIComponent(String(productId));
  const envUrl = import.meta.env.VITE_SALEOR_DASHBOARD_URL;
  if (envUrl) return `${String(envUrl).replace(/\/+$/, '')}/products/${enc}`;
  const domain = import.meta.env.VITE_DOMAIN_NAME;
  if (domain) return `https://dashboard.${domain}/products/${enc}`;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.includes('admin.')) return `https://${host.replace('admin.', 'dashboard.')}/products/${enc}`;
    if (host.startsWith('dashboard.')) return `https://${host}/products/${enc}`;
  }
  return `https://dashboard.artemify.cloud/products/${enc}`;
};

// Rial-only formatters — locale aware
const formatPriceRial = (amount, locale) => {
  if (amount == null || isNaN(amount)) return '—';
  const n = Number(amount);
  const numLocale = locale === 'fa' ? 'fa-IR' : 'en-US';
  const formatted = new Intl.NumberFormat(numLocale, { maximumFractionDigits: 0 }).format(n);
  return locale === 'fa' ? `${formatted} ریال` : `${formatted} IRR`;
};

const formatCompactRial = (amount, locale) => {
  if (amount == null || isNaN(amount) || amount === 0) return '—';
  const n = Number(amount);
  if (locale === 'fa') {
    if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} میلیارد ریال`;
    if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} میلیون ریال`;
    if (n >= 1_000) return `${n.toLocaleString('fa-IR')} ریال`;
    return `${n.toLocaleString('fa-IR')} ریال`;
  }
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B IRR`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M IRR`;
  if (n >= 1000) return `${new Intl.NumberFormat('en-US').format(Math.round(n))} IRR`;
  return `${n} IRR`;
};

const formatRelative = (iso, t, locale) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now - d;
  const days = Math.floor(diffMs / 86400000);
  if (days === 0) {
    const hrs = Math.floor(diffMs / 3600000);
    if (hrs === 0) return t('inventory:justNow');
    return t('inventory:hoursAgo', { count: hrs });
  }
  if (days === 1) return t('inventory:oneDayAgo');
  if (days < 30) return t('inventory:daysAgo', { count: days });
  const months = Math.floor(days / 30);
  if (months < 12) return t('inventory:monthsAgo', { count: months });
  return t('inventory:yearsAgo', { count: Math.floor(months / 12) });
};

const getStockState = (total) => {
  if (total === 0) return 'out';
  if (total <= 5) return 'low';
  return 'in';
};

const InventoryMonitor = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'fa' ? 'fa' : 'en';

  // Locale-aware meta — labels via t()
  const STALE_META = {
    critical: { label: t('inventory:staleCritical'), short: locale === 'fa' ? 'بیش از ۳۰ روز' : '>30d', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500' },
    warning: { label: t('inventory:staleWarning'), short: locale === 'fa' ? '۱۴–۳۰ روز' : '14–30d', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30', dot: 'bg-amber-500' },
    notice: { label: t('inventory:staleNotice'), short: locale === 'fa' ? '۷–۱۴ روز' : '7–14d', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500' },
    fresh: { label: t('inventory:staleFresh'), short: locale === 'fa' ? 'کمتر از ۷ روز' : '<7d', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', dot: 'bg-emerald-500' },
  };
  const STOCK_META = {
    out: { label: t('inventory:outBadge'), color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
    low: { label: t('inventory:lowBadge'), color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
    in: { label: t('inventory:inBadge'), color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
  };

  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState(null);
  const [categories, setCategories] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [staleFilter, setStaleFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated_at');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [countingMode, setCountingMode] = useState(false);

  useEffect(() => {
    const tt = setTimeout(() => setDebouncedSearch(search.trim()), 380);
    return () => clearTimeout(tt);
  }, [search]);
  useEffect(() => { setPage(1); }, [debouncedSearch, staleFilter, stockFilter, categoryFilter, sortBy, sortOrder, limit]);

  const fetchCategories = useCallback(async () => {
    try {
      const token = getAccessToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const res = await fetch(`${API_URL}/api/admin/inventory/categories`, {
        headers, credentials: 'include',
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch { /* ignore */ }
  }, []);
  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const statsAbortRef = useRef(null);

  const fetchStats = useCallback(async () => {
    statsAbortRef.current?.abort();
    const controller = new AbortController();
    statsAbortRef.current = controller;
    const { signal } = controller;
    setStatsLoading(true);
    try {
      const token = getAccessToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const res = await fetch(`${API_URL}/api/admin/inventory/stats?${params}`, {
        headers, credentials: 'include', signal,
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch (e) {
      if (e?.name !== 'AbortError') { /* ignore */ }
    }
    finally {
      if (!signal?.aborted) setStatsLoading(false);
    }
  }, [debouncedSearch, categoryFilter]);

  const productsAbortRef = useRef(null);

  const fetchProducts = useCallback(async () => {
    productsAbortRef.current?.abort();
    const controller = new AbortController();
    productsAbortRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const params = new URLSearchParams({ page: String(page), limit: String(limit), sortBy, sortOrder });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (staleFilter !== 'all') params.set('stale', staleFilter);
      if (stockFilter !== 'all') params.set('stockStatus', stockFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const res = await fetch(`${API_URL}/api/admin/inventory?${params}`, {
        headers, credentials: 'include', signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.success) { setProducts(data.data); setTotal(data.meta.total); }
      else setError(data.error || t('inventory:errorLoad'));
    } catch (e) {
      if (e?.name === 'AbortError') return;
      setError(e.message || t('inventory:errorLoad'));
    }
    finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, limit, debouncedSearch, staleFilter, stockFilter, categoryFilter, sortBy, sortOrder, t]);

  useEffect(() => {
    fetchProducts();
    return () => productsAbortRef.current?.abort();
  }, [fetchProducts]);
  useEffect(() => {
    fetchStats();
    return () => statsAbortRef.current?.abort();
  }, [fetchStats]);

  const totalPages = Math.ceil(total / limit);
  const toggleSort = (col) => {
    if (sortBy === col) setSortOrder(o => o === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortOrder(col === 'updated_at' ? 'asc' : 'desc'); }
  };
  const clearFilters = () => { setSearch(''); setStaleFilter('all'); setStockFilter('all'); setCategoryFilter('all'); setSortBy('updated_at'); setSortOrder('asc'); };
  const hasActiveFilters = search || staleFilter !== 'all' || stockFilter !== 'all' || categoryFilter !== 'all';

  const pageTotals = products.reduce((acc, p) => {
    acc.units += Number(p.totalStock || 0);
    acc.value += Number(p.inventoryValue || 0);
    if (p.staleness === 'critical') acc.critical += 1;
    if (Number(p.totalStock || 0) === 0) acc.out += 1;
    return acc;
  }, { units: 0, value: 0, critical: 0, out: 0 });

  const handleExport = async () => {
    setExporting(true);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (staleFilter !== 'all') params.set('stale', staleFilter);
      if (stockFilter !== 'all') params.set('stockStatus', stockFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const res = await fetch(`${API_URL}/api/admin/inventory/export?${params}`, {
        headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
      });
      if (!res.ok) throw new Error(t('inventory:errorExport'));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inventory-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) { alert(e.message || t('inventory:errorExport')); }
    finally { setExporting(false); }
  };
  const handlePrint = () => window.print();
  const openDetails = (p) => setSelected(p);

  return (
    <div className="min-h-screen bg-black">
      <style>{`@media print{header,.no-print{display:none!important}body{background:white!important}.print-only{display:block!important}.print-card{border:1px solid #e5e7eb!important;background:white!important;color:black!important}table{font-size:9px!important}th,td{border:1px solid #d1d5db!important;color:black!important}}.print-only{display:none}`}</style>
      <div className="no-print"><Header /></div>
      <div className="p-3 sm:p-4 md:p-6 max-w-[1600px] mx-auto pt-[72px] md:pt-24">
        <div className="print-only mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-xl font-bold text-black">{t('inventory:inventoryCountingSheet')}</h1>
              <p className="text-xs text-gray-600 mt-1">{t('inventory:generationMeta', { date: new Date().toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-GB'), filters: hasActiveFilters ? [debouncedSearch && `"${debouncedSearch}"`, staleFilter !== 'all' && staleFilter, stockFilter !== 'all' && stockFilter, categoryFilter !== 'all' && categoryFilter].filter(Boolean).join(', ') : t('inventory:allProductsFilter') })}</p>
            </div>
            <div className="text-right text-xs text-gray-600">
              <p>{t('inventory:totalProductsShort', { count: total })}</p>
              <p>{t('inventory:preparedBy')}</p>
              <p>{t('inventory:dateLabel')}</p>
            </div>
          </div>
        </div>

        <div className="no-print flex flex-col gap-3 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center flex-shrink-0"><Warehouse className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" /></div>
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-semibold text-white tracking-tight leading-tight">{t('inventory:title')}</h1>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-500"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> {t('inventory:saleorLive')}</span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400"><Calculator className="w-3 h-3" /> {t('inventory:accountantReady')}</span>
              </div>
              <p className="text-neutral-500 mt-2 text-xs sm:text-sm leading-relaxed">{t('inventory:subtitle')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button onClick={() => setCountingMode(v => !v)} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors ${countingMode ? 'bg-amber-500/20 border-amber-500/30 text-amber-300' : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'}`}><ListOrdered className="w-4 h-4" /> {countingMode ? t('inventory:exitCounting') : t('inventory:countingSheet')}</button>
              <button onClick={handlePrint} className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs sm:text-sm text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"><Printer className="w-4 h-4" /> <span className="hidden sm:inline">{t('inventory:print')}</span></button>
              <button onClick={handleExport} disabled={exporting} className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-500/20 border border-indigo-500/30 rounded-xl text-xs sm:text-sm text-indigo-300 hover:bg-indigo-500/30 transition-colors disabled:opacity-50">{exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} {t('inventory:exportCsv')}</button>
              <button onClick={() => { fetchProducts(); fetchStats(); }} className="p-2 bg-white/5 border border-white/10 rounded-xl text-neutral-400 hover:text-white transition-colors"><RefreshCw className="w-4 h-4" /></button>
            </div>
          </div>

          {products.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
              <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                <span className="text-xs text-neutral-500 flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5" /> {t('inventory:pageValue')}</span>
                <span className="text-sm font-semibold text-white">{formatCompactRial(pageTotals.value, locale)}</span>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                <span className="text-xs text-neutral-500">{t('inventory:unitsPage')}</span>
                <span className="text-sm font-semibold text-white">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(pageTotals.units)}</span>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                <span className="text-xs text-neutral-500">{t('inventory:avgUnitPrice')}</span>
                <span className="text-sm font-semibold text-white">{pageTotals.units ? formatPriceRial(Math.round(pageTotals.value / Math.max(1, pageTotals.units)), locale) : '—'}</span>
              </div>
              <div className={`border rounded-xl px-3 py-2.5 flex items-center justify-between ${pageTotals.critical > 0 ? 'bg-red-500/10 border-red-500/20' : 'bg-emerald-500/5 border-emerald-500/20'}`}>
                <span className={`text-xs ${pageTotals.critical > 0 ? 'text-red-400' : 'text-emerald-400'}`}>{t('inventory:staleOutPage')}</span>
                <span className={`text-sm font-semibold ${pageTotals.critical > 0 ? 'text-red-400' : 'text-emerald-400'}`}>{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(pageTotals.critical)} / {new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(pageTotals.out)}</span>
              </div>
            </div>
          )}
        </div>

        {stats && (
          <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-6">
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><Boxes className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white flex-shrink-0" /><span className="text-xs text-neutral-500 uppercase tracking-wider leading-tight">{t('inventory:totalProducts')}</span></div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-white">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.totalProducts)}</p>
              <p className="text-xs text-neutral-600 mt-1">{t('inventory:unitsTotal', { count: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.stock.totalUnits) })}</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 flex-shrink-0" /><span className="text-xs text-neutral-500 uppercase tracking-wider">{t('inventory:valuation')}</span></div>
              <p className="text-sm sm:text-base md:text-lg font-semibold text-emerald-400 truncate" title={formatPriceRial(stats.valuation?.totalValue || 0, locale)}>{formatCompactRial(stats.valuation?.totalValue || 0, locale)}</p>
              <p className="text-xs text-neutral-600 mt-1">{t('inventory:priceTimesStock')}</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 flex-shrink-0" /><span className="text-xs text-red-400 uppercase tracking-wider">{t('inventory:critical')}</span></div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-red-400">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.stale.critical)}</p>
              <p className="text-xs text-red-400/60 mt-1">{t('inventory:criticalDesc')}</p>
            </div>
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 flex-shrink-0" /><span className="text-xs text-amber-400 uppercase tracking-wider">{t('inventory:warning')}</span></div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-amber-400">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.stale.warning)}</p>
              <p className="text-xs text-amber-400/60 mt-1">{t('inventory:warningDesc')}</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-neutral-400 flex-shrink-0" /><span className="text-xs text-neutral-500 uppercase tracking-wider">{t('inventory:outLow')}</span></div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-white">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.stock.outOfStock)} <span className="text-sm text-neutral-500">/ {new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.stock.lowStock)}</span></p>
              <p className="text-xs text-neutral-600 mt-1">{t('inventory:outLowDesc')}</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><CheckCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 flex-shrink-0" /><span className="text-xs text-neutral-500 uppercase tracking-wider">{t('inventory:fresh')}</span></div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-emerald-400">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats.stale.fresh)}</p>
              <p className="text-xs text-neutral-600 mt-1">{t('inventory:freshDesc')}</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4 col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2"><Banknote className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-400 flex-shrink-0" /><span className="text-xs text-neutral-500 uppercase tracking-wider">{t('inventory:priceRange')}</span></div>
              <p className="text-xs sm:text-sm font-semibold text-white truncate">{stats.price.min != null ? formatPriceRial(stats.price.min, locale) : '—'}</p>
              <p className="text-xs text-neutral-500 mt-1 truncate">{t('inventory:to')} {stats.price.max != null ? formatPriceRial(stats.price.max, locale) : '—'}</p>
            </div>
          </div>
        )}
        {statsLoading && !stats && <div className="no-print flex justify-center py-6"><LoadingSpinner /></div>}

        <div className="no-print bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4 mb-4 sm:mb-6">
          <div className="flex flex-col gap-3">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
              <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder={t('inventory:searchPlaceholder')} className="w-full pl-10 pr-10 py-2.5 sm:py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
              {search && <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"><X className="w-4 h-4" /></button>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3">
              <div className="relative">
                <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={staleFilter} onChange={e => setStaleFilter(e.target.value)} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="all">{t('inventory:allFreshness')}</option>
                  <option value="critical">{t('inventory:criticalOpt')}</option>
                  <option value="warning">{t('inventory:warningOpt')}</option>
                  <option value="notice">{t('inventory:noticeOpt')}</option>
                  <option value="fresh">{t('inventory:freshOpt')}</option>
                  <option value="stale">{t('inventory:allStaleOpt')}</option>
                </select>
              </div>
              <div className="relative">
                <Warehouse className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={stockFilter} onChange={e => setStockFilter(e.target.value)} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="all">{t('inventory:allStock')}</option>
                  <option value="out">{t('inventory:outOfStock')}</option>
                  <option value="low">{t('inventory:lowStock')}</option>
                  <option value="in_stock">{t('inventory:inStock')}</option>
                </select>
              </div>
              <div className="relative">
                <Tag className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="all">{t('inventory:allCategories')}</option>
                  {categories.map(c => <option key={c.id} value={c.slug}>{c.name} ({new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(c.product_count)})</option>)}
                </select>
              </div>
              <div className="relative">
                <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={`${sortBy}:${sortOrder}`} onChange={e => { const [c, o] = e.target.value.split(':'); setSortBy(c); setSortOrder(o); }} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="updated_at:asc">{t('inventory:oldestFirst')}</option>
                  <option value="updated_at:desc">{t('inventory:newestFirst')}</option>
                  <option value="name:asc">{t('inventory:nameAZ')}</option>
                  <option value="name:desc">{t('inventory:nameZA')}</option>
                  <option value="stock:desc">{t('inventory:stockHighLow')}</option>
                  <option value="stock:asc">{t('inventory:stockLowHigh')}</option>
                  <option value="price:desc">{t('inventory:priceHighLow')}</option>
                  <option value="price:asc">{t('inventory:priceLowHigh')}</option>
                </select>
              </div>
              <div className="flex gap-2">
                <select value={String(limit)} onChange={e => setLimit(parseInt(e.target.value, 10))} className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none">
                  <option value="20">{t('inventory:perPage', { count: 20 })}</option>
                  <option value="50">{t('inventory:perPage', { count: 50 })}</option>
                  <option value="100">{t('inventory:perPage', { count: 100 })}</option>
                </select>
                {hasActiveFilters && <button onClick={clearFilters} className="px-4 py-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 hover:bg-red-500/20 whitespace-nowrap">{t('inventory:clear')}</button>}
              </div>
            </div>
          </div>
          {debouncedSearch && <p className="text-xs text-neutral-500 mt-3">{t('inventory:searchActive', { term: debouncedSearch, count: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(total) })}</p>}
          <div className="flex items-center gap-1.5 sm:gap-2 mt-3 flex-wrap">
            <span className="text-xs text-neutral-600">{t('inventory:thresholds')}</span>
            {Object.entries(STALE_META).map(([k, v]) => (
              <span key={k} className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 rounded-md text-xs border ${v.bg} ${v.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${v.dot} hidden sm:inline-block`} /> <span className="hidden sm:inline">{v.label}</span><span className="sm:hidden">{v.short}</span>
              </span>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12 sm:py-20"><LoadingSpinner /></div>
        ) : error ? (
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={() => fetchProducts()} className="mt-3 text-xs text-red-300 underline">{t('inventory:retry')}</button>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 sm:py-20 bg-white/[0.02] border border-white/5 rounded-xl">
            <Package className="w-10 h-10 sm:w-12 sm:h-12 text-neutral-700 mx-auto mb-4" />
            <p className="text-neutral-500 text-sm">{t('inventory:noMatch')}</p>
            {hasActiveFilters && <button onClick={clearFilters} className="mt-2 text-sm text-indigo-400 hover:text-indigo-300">{t('inventory:clearFilters')}</button>}
          </div>
        ) : (
          <>
            <div className={`${countingMode ? 'hidden' : 'hidden md:block'} bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden`}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[980px]">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.02]">
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider w-8">#</th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider min-w-[260px]">{t('inventory:productSku')}</th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider min-w-[90px]">{t('inventory:category')}</th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('price')}><span className="flex items-center justify-end gap-1">{t('inventory:unitPrice')} <ArrowUpDown className="w-3 h-3" /></span></th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('stock')}><span className="flex items-center justify-end gap-1">{t('inventory:stock')} <ArrowUpDown className="w-3 h-3" /></span></th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider hidden xl:table-cell">{t('inventory:totalValue')}</th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('updated_at')}><span className="flex items-center gap-1">{t('inventory:lastUpdate')} <ArrowUpDown className="w-3 h-3" /></span></th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('inventory:freshness')}</th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider no-print"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p, idx) => {
                      const st = STALE_META[p.staleness] || STALE_META.fresh;
                      const stockState = getStockState(p.totalStock);
                      const sm = STOCK_META[stockState];
                      const isCritical = p.staleness === 'critical';
                      const isWarning = p.staleness === 'warning';
                      const skuText = p.variants?.[0]?.sku || p.variants?.map(v => v.sku).filter(Boolean).slice(0, 2).join(', ') || '—';
                      return (
                        <tr key={p.id} onClick={() => openDetails(p)} className={`border-b border-white/5 hover:bg-white/[0.04] transition-colors cursor-pointer ${isCritical ? 'bg-red-500/[0.06]' : isWarning ? 'bg-amber-500/[0.04]' : ''}`}>
                          <td className="px-3 py-3 text-neutral-500 text-xs font-mono">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format((page - 1) * limit + idx + 1)}</td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {p.thumbnailUrl ? <img src={p.thumbnailUrl} alt={p.name} className="w-9 h-9 rounded-lg object-cover bg-white/5 border border-white/10 flex-shrink-0" /> : <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0"><Package className="w-4 h-4 text-neutral-600" /></div>}
                              <div className="min-w-0">
                                <p className="text-white font-medium truncate max-w-[240px]" title={p.name}>{p.name}</p>
                                <p className="text-xs text-indigo-300 font-mono truncate max-w-[240px]">{skuText}</p>
                                <p className="text-xs text-neutral-600 font-mono truncate max-w-[240px] hidden sm:block">{p.slug}</p>
                                <span className="inline-flex items-center gap-1 text-xs text-neutral-600 sm:hidden"><Layers className="w-3 h-3" /> {p.variantCount} {t('inventory:variants')}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">{p.category ? <span className="inline-flex px-2 py-0.5 rounded text-xs bg-white/5 border border-white/10 text-neutral-400 max-w-[120px] truncate">{p.category.name}</span> : <span className="text-neutral-700 text-xs">—</span>}<div className="text-xs text-neutral-600 mt-1">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.variantCount)} {t('inventory:variants')}</div></td>
                          <td className="px-3 py-3 text-right">{p.price.min != null ? <div><p className="text-white font-medium whitespace-nowrap text-xs sm:text-sm">{formatPriceRial(p.price.min, locale)}</p>{p.price.min !== p.price.max && p.price.max != null && <p className="text-xs text-neutral-500 whitespace-nowrap">{t('inventory:to')} {formatPriceRial(p.price.max, locale)}</p>}{p.price.hasDiscount && <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><TrendingDown className="w-3 h-3" /> {t('inventory:discounted')}</span>}</div> : <span className="text-neutral-600 text-xs">{t('inventory:noPrice')}</span>}</td>
                          <td className="px-3 py-3 text-right"><div className="flex flex-col items-end gap-1"><span className="text-white font-medium text-sm">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.totalStock)}</span><span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-medium border ${sm.bg} ${sm.color}`}>{sm.label}</span></div></td>
                          <td className="px-3 py-3 text-right hidden xl:table-cell"><span className="text-white font-medium text-sm whitespace-nowrap">{p.inventoryValue != null && p.inventoryValue > 0 ? formatPriceRial(Math.round(p.inventoryValue), locale) : '—'}</span>{p.totalStock > 0 && p.price.min != null && <p className="text-xs text-neutral-600">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.totalStock)} × {formatPriceRial(p.price.min, locale)}</p>}</td>
                          <td className="px-3 py-3"><div><p className={`text-xs sm:text-sm font-medium whitespace-nowrap ${isCritical ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white'}`}>{formatRelative(p.updatedAt, t, locale)}</p><p className="text-xs text-neutral-500 whitespace-nowrap hidden sm:block">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-GB') : '—'}</p><p className="text-xs text-neutral-600">{t('inventory:daysAgo', { count: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.daysSinceUpdate) })}</p></div></td>
                          <td className="px-3 py-3"><span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${st.bg} ${st.color}`}><span className={`w-1.5 h-1.5 rounded-full ${st.dot} hidden sm:inline-block`} /> {st.short}</span>{isCritical && <p className="text-xs text-red-400/70 mt-1 hidden sm:flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {t('inventory:staleLabel')}</p>}</td>
                          <td className="px-3 py-3 text-right no-print" onClick={e => e.stopPropagation()}>
                            <button onClick={() => openDetails(p)} className="inline-flex items-center justify-center gap-2 px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 hover:border-indigo-500/30 transition-colors" title={t('inventory:viewDetails')}>
                              <Eye className="w-5 h-5" />
                              <span className="hidden xl:inline text-xs font-medium">{t('inventory:viewDetails')}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-white/20 bg-white/[0.04] font-medium">
                      <td colSpan={4} className="px-3 py-3 text-right text-xs text-neutral-400 uppercase tracking-wider">{t('inventory:pageTotals')}</td>
                      <td className="px-3 py-3 text-right text-white">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(pageTotals.units)} {locale === 'fa' ? 'واحد' : 'units'}</td>
                      <td className="px-3 py-3 text-right text-white hidden xl:table-cell">{formatPriceRial(Math.round(pageTotals.value), locale)}</td>
                      <td colSpan={3} className="px-3 py-3 text-xs text-neutral-500">{t('inventory:ofTotal', { total: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(stats?.stock?.totalUnits || 0), valuation: formatCompactRial(stats?.valuation?.totalValue || 0, locale) })}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {countingMode && (
              <div className="bg-white border border-gray-300 rounded-xl overflow-hidden text-black">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs min-w-[860px]">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-300">
                        <th className="text-left px-2 py-2 border-r border-gray-300 w-8">#</th>
                        <th className="text-left px-2 py-2 border-r border-gray-300 min-w-[200px]">{t('inventory:countingTitle')}</th>
                        <th className="text-left px-2 py-2 border-r border-gray-300">{t('inventory:category')}</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300">{t('inventory:unitPrice')}</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300">{t('inventory:stock')}</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300 bg-amber-50">{t('inventory:counted')}</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300 bg-amber-50">{t('inventory:diff')}</th>
                        <th className="text-right px-2 py-2">{t('inventory:totalValue')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((p, idx) => (
                        <tr key={p.id} className={`border-b border-gray-200 ${p.staleness === 'critical' ? 'bg-red-50' : ''}`}>
                          <td className="px-2 py-2 border-r border-gray-200 font-mono">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format((page - 1) * limit + idx + 1)}</td>
                          <td className="px-2 py-2 border-r border-gray-200"><div className="font-medium truncate max-w-[220px] text-black">{p.name}</div><div className="font-mono text-gray-600 text-xs truncate max-w-[220px]">{p.variants?.[0]?.sku || p.slug}</div></td>
                          <td className="px-2 py-2 border-r border-gray-200">{p.category?.name || '—'}</td>
                          <td className="px-2 py-2 border-r border-gray-200 text-right font-mono">{p.price.min != null ? formatPriceRial(Math.round(p.price.min), locale) : '—'}</td>
                          <td className="px-2 py-2 border-r border-gray-200 text-right font-bold">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.totalStock)}</td>
                          <td className="px-2 py-2 border-r border-gray-200 bg-amber-50 border border-dashed border-amber-300 min-w-[70px]"></td>
                          <td className="px-2 py-2 border-r border-gray-200 bg-amber-50"></td>
                          <td className="px-2 py-2 text-right font-mono">{p.inventoryValue ? formatPriceRial(Math.round(p.inventoryValue), locale) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gray-100 font-bold border-t-2 border-gray-400">
                        <td colSpan={4} className="px-2 py-2 text-right">{t('inventory:pageTotals')}</td>
                        <td className="px-2 py-2 text-right">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(pageTotals.units)}</td>
                        <td className="px-2 py-2 bg-amber-100"></td>
                        <td className="px-2 py-2 bg-amber-100"></td>
                        <td className="px-2 py-2 text-right">{formatPriceRial(Math.round(pageTotals.value), locale)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="text-xs text-gray-500 p-3">{t('inventory:signature')}</p>
                <div className="flex justify-end gap-2 p-3 border-t border-gray-200 no-print">
                  <button onClick={handlePrint} className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white rounded-xl text-sm"><Printer className="w-4 h-4" /> {t('inventory:printSheet')}</button>
                  <button onClick={handleExport} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-xl text-sm"><FileSpreadsheet className="w-4 h-4" /> {t('inventory:exportCsv')}</button>
                </div>
              </div>
            )}

            <div className={`${countingMode ? 'hidden' : 'md:hidden'} space-y-2 sm:space-y-3`}>
              {products.map((p, idx) => {
                const st = STALE_META[p.staleness] || STALE_META.fresh;
                const stockState = getStockState(p.totalStock);
                const sm = STOCK_META[stockState];
                const isCritical = p.staleness === 'critical';
                const skuText = p.variants?.[0]?.sku || '—';
                return (
                  <div key={p.id} onClick={() => openDetails(p)} className={`w-full text-left rounded-xl p-3 sm:p-4 border transition-colors cursor-pointer group ${isCritical ? 'bg-red-500/10 border-red-500/30 hover:bg-red-500/15' : p.staleness === 'warning' ? 'bg-amber-500/5 border-amber-500/20 hover:bg-amber-500/10' : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/20'}`}>
                    <div className="flex items-start gap-3">
                      {p.thumbnailUrl ? <img src={p.thumbnailUrl} alt={p.name} className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg object-cover bg-white/5 border border-white/10 flex-shrink-0" /> : <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0"><Package className="w-5 h-5 text-neutral-600" /></div>}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-white font-medium text-sm sm:text-base truncate pr-2 leading-tight group-hover:text-indigo-300 transition-colors">{p.name}</p>
                          <span className="text-xs font-mono text-neutral-500 flex-shrink-0">#{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format((page - 1) * limit + idx + 1)}</span>
                        </div>
                        <p className="text-xs font-mono text-indigo-300 truncate mt-0.5 flex items-center gap-1"><Hash className="w-3 h-3 flex-shrink-0" />{skuText}</p>
                        <p className="text-xs text-neutral-600 font-mono truncate">{p.slug}</p>
                        <div className="flex items-center gap-1.5 sm:gap-2 mt-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${st.bg} ${st.color}`}><span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} /> {st.short}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${sm.bg} ${sm.color}`}>{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.totalStock)} {locale === 'fa' ? 'واحد' : 'u'}</span>
                          {p.category && <span className="inline-flex px-1.5 py-0.5 rounded text-xs bg-white/5 border border-white/10 text-neutral-500 truncate max-w-[90px]">{p.category.name}</span>}
                        </div>
                      </div>
                      <div className="flex flex-col items-center gap-1 flex-shrink-0">
                        <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 group-hover:bg-indigo-500/20 group-hover:border-indigo-500/30 flex items-center justify-center transition-colors">
                          <Eye className="w-5 h-5 text-neutral-400 group-hover:text-indigo-300" />
                        </div>
                        <span className="text-[10px] text-neutral-600 group-hover:text-indigo-400">{locale === 'fa' ? 'جزئیات' : 'View'}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-3 pt-3 border-t border-white/5">
                      <div className="min-w-0"><p className="text-xs text-neutral-500 uppercase tracking-wider flex items-center gap-1"><Banknote className="w-3 h-3" /> {t('inventory:price')}</p><p className="text-xs sm:text-sm text-white font-medium truncate mt-1">{p.price.min != null ? formatPriceRial(p.price.min, locale) : '—'}</p></div>
                      <div className="text-center"><p className="text-xs text-neutral-500 uppercase tracking-wider">{t('inventory:stock')}</p><p className="text-sm sm:text-base text-white font-bold mt-1">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.totalStock)}</p></div>
                      <div className="text-right min-w-0"><p className="text-xs text-neutral-500 uppercase tracking-wider flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /> {t('inventory:value')}</p><p className="text-xs sm:text-sm text-emerald-400 font-medium truncate mt-1">{p.inventoryValue ? formatPriceRial(Math.round(p.inventoryValue), locale) : '—'}</p></div>
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                      <span className="text-xs text-neutral-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> {formatRelative(p.updatedAt, t, locale)} · {t('inventory:daysAgo', { count: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.daysSinceUpdate) })}</span>
                      <span className="text-xs text-neutral-600">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(p.variants?.length || 0)} {t('inventory:variants')}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="no-print flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 sm:mt-6">
                <p className="text-xs text-neutral-500 order-2 sm:order-1 text-center sm:text-left">{t('inventory:showing', { from: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format((page - 1) * limit + 1), to: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(Math.min(page * limit, total)), total: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(total), page: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(page), totalPages: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(totalPages) })}</p>
                <div className="flex items-center gap-2 order-1 sm:order-2 w-full sm:w-auto justify-center">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white disabled:opacity-30"><ChevronLeft className="w-4 h-4" /> {t('inventory:prev')}</button>
                  <span className="hidden sm:inline-flex items-center px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-neutral-400">{t('inventory:pageOf', { page: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(page), totalPages: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(totalPages) })}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white disabled:opacity-30">{t('inventory:next')} <ChevronRight className="w-4 h-4" /></button>
                </div>
              </div>
            )}
            <div className="print-only mt-6"><p className="text-xs text-gray-500 mb-2">{t('inventory:fullDataPrint', { total: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(total), date: new Date().toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-GB') })}</p></div>
          </>
        )}

        {selected && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setSelected(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[90vh] sm:max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3 p-4 sm:p-6 border-b border-white/10 sticky top-0 bg-neutral-900 z-10">
                <div className="flex gap-3 min-w-0 flex-1">
                  {selected.thumbnailUrl ? <img src={selected.thumbnailUrl} alt={selected.name} className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover bg-white/5 border border-white/10 flex-shrink-0" /> : <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0"><Package className="w-6 h-6 text-neutral-600" /></div>}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-lg font-semibold text-white leading-tight line-clamp-2">{selected.name}</h2>
                    <p className="text-xs font-mono text-indigo-300 truncate mt-1">{selected.variants?.[0]?.sku || selected.slug}</p>
                    <p className="text-xs text-neutral-500 font-mono truncate hidden sm:block">{selected.slug}</p>
                    {selected.category && <p className="text-xs text-neutral-400 mt-1 truncate">{selected.category.name} · {selected.category.slug}</p>}
                  </div>
                </div>
                <button onClick={() => setSelected(null)} className="text-neutral-500 hover:text-white flex-shrink-0 p-2 -m-2"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
                {(() => {
                  const st = STALE_META[selected.staleness];
                  const isStale = selected.staleness !== 'fresh';
                  return (
                    <div className={`rounded-xl border p-3 sm:p-4 flex items-start gap-3 ${isStale ? (selected.staleness === 'critical' ? 'bg-red-500/10 border-red-500/30' : 'bg-amber-500/10 border-amber-500/30') : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isStale ? 'bg-red-500/20' : 'bg-emerald-500/20'}`}>{isStale ? <AlertTriangle className={`w-4 h-4 ${selected.staleness === 'critical' ? 'text-red-400' : 'text-amber-400'}`} /> : <CheckCircle className="w-4 h-4 text-emerald-400" />}</div>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${st.color}`}>{st.label} — {t('inventory:daysAgo', { count: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(selected.daysSinceUpdate) })}</p>
                        <p className="text-xs text-neutral-500 mt-1 break-words">{t('inventory:updated')}: {selected.updatedAt ? new Date(selected.updatedAt).toLocaleString(locale === 'fa' ? 'fa-IR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</p>
                        {isStale && <p className="text-xs text-neutral-400 mt-1">{locale === 'fa' ? 'قدیمی — در ابتدای لیست حسابداری اولویت دارد.' : 'Stale — prioritized at top of list for accountant review.'}</p>}
                      </div>
                    </div>
                  );
                })()}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Banknote className="w-3.5 h-3.5" /> {t('inventory:unitPrice')}</p>
                    {selected.price.min != null ? <><p className="text-white font-semibold text-sm sm:text-base whitespace-nowrap">{selected.price.min === selected.price.max ? formatPriceRial(selected.price.min, locale) : `${formatPriceRial(selected.price.min, locale)} — ${formatPriceRial(selected.price.max, locale)}`}</p><p className="text-xs text-neutral-600 mt-1">ریال</p></> : <p className="text-neutral-500 text-sm">{t('inventory:noPrice')}</p>}
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Warehouse className="w-3.5 h-3.5" /> {t('inventory:stock')}</p>
                    <p className="text-white font-semibold text-lg sm:text-xl">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(selected.totalStock)} <span className="text-xs font-normal text-neutral-500">{locale === 'fa' ? 'واحد' : 'units'}</span></p>
                    <p className="text-xs text-emerald-400 mt-1">{t('inventory:totalValue')}: {formatPriceRial(Math.round(selected.inventoryValue || 0), locale)}</p>
                    <p className="text-xs text-neutral-500 mt-1">{t('inventory:priceTimesStock')}: {selected.totalStock} × {formatPriceRial(selected.price.min ?? 0, locale).split(' ')[0]}</p>
                  </div>
                </div>
                {selected.warehouses?.length > 0 && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Warehouse className="w-4 h-4 text-neutral-500" /> {t('inventory:warehouses', { count: selected.warehouses.length })}</h3>
                    <div className="space-y-2">
                      {selected.warehouses.map(w => (
                        <div key={w.warehouseId} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 gap-3">
                          <span className="text-sm text-white truncate">{w.warehouseName || w.warehouseSlug || w.warehouseId}</span>
                          <span className="text-xs font-mono text-neutral-400 flex-shrink-0">{new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(w.available ?? w.quantity)} {t('inventory:available')} <span className="text-neutral-600">({new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(w.quantity)} {t('inventory:total')}, {new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(w.allocated)} {t('inventory:allocated')})</span></span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selected.variants?.length > 0 && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Layers className="w-4 h-4 text-neutral-500" /> {t('inventory:variants')} ({new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(selected.variants.length)})</h3>
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                      {selected.variants.map(v => (
                        <div key={v.id} className="flex items-start justify-between py-2.5 border-b border-white/5 last:border-0 gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-white truncate">{v.name || v.sku || v.id}</p>
                            {v.sku && <p className="text-xs text-indigo-300 font-mono">{t('inventory:skuLabel', { sku: v.sku })}</p>}
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-sm text-white font-medium whitespace-nowrap">{v.price != null ? formatPriceRial(v.price, locale) : '—'}</p>
                            <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${v.quantityAvailable === 0 ? 'bg-red-500/10 border-red-500/20 text-red-400' : v.quantityAvailable <= 5 ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'}`}>{t('inventory:quantityAvailable', { count: new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(v.quantityAvailable) })}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selected.description && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <h3 className="text-sm font-medium text-white mb-2">{t('inventory:description')}</h3>
                    <p className="text-sm text-neutral-400 leading-relaxed line-clamp-6">{selected.description}</p>
                  </div>
                )}
                <div className="text-xs text-neutral-600 space-y-1 font-mono break-all">
                  <p>ID: <span className="text-neutral-400">{selected.id}</span></p>
                  <p>Slug: <span className="text-neutral-400">{selected.slug}</span></p>
                </div>

                {/* ── Saleor action ── opens product in Saleor Dashboard for full management */}
                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <a
                    href={getSaleorProductUrl(selected.id) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white rounded-xl text-sm font-medium transition-colors shadow-lg shadow-indigo-500/20"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {t('inventory:openInSaleor')}
                  </a>
                  <button
                    onClick={() => {
                      const url = getSaleorProductUrl(selected.id);
                      if (url) navigator.clipboard?.writeText(url);
                    }}
                    className="sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-neutral-300 hover:text-white rounded-xl text-sm font-medium transition-colors"
                    title={t('inventory:copySaleorLink')}
                  >
                    <Hash className="w-4 h-4" />
                    {t('inventory:copyLink')}
                  </button>
                </div>
                <p className="text-xs text-neutral-600 text-center">
                  {t('inventory:saleorHint')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryMonitor;
