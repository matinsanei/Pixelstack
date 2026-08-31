import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAccessToken } from 'services/authStore';
import {
  Search, Package, AlertTriangle, Clock, RefreshCw, ChevronLeft, ChevronRight,
  ArrowUpDown, Warehouse, Banknote, TrendingDown, X, Eye, Layers, Timer, Filter,
  AlertCircle, CheckCircle, Boxes, Download, Printer, Calculator, FileSpreadsheet,
  Hash, Tag, Calendar, ListOrdered, BarChart3,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const STALE_META = {
  critical: { label: 'Critical (>30d)', short: '>30d', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500', row: 'bg-red-500/[0.04]' },
  warning: { label: 'Warning (14-30d)', short: '14-30d', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30', dot: 'bg-amber-500', row: 'bg-amber-500/[0.04]' },
  notice: { label: 'Notice (7-14d)', short: '7-14d', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500', row: 'bg-yellow-500/[0.04]' },
  fresh: { label: 'Fresh (<7d)', short: '<7d', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', dot: 'bg-emerald-500', row: '' },
};

const STOCK_META = {
  out: { label: 'Out', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
  low: { label: 'Low 1-5', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
  in: { label: 'In stock', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
};

const formatPrice = (amount, currency) => {
  if (amount == null || isNaN(amount)) return '—';
  const n = Number(amount);
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n)} ${currency || 'IRR'}`;
};
const formatCurrencyCompact = (amount, currency) => {
  if (amount == null || isNaN(amount) || amount === 0) return '—';
  const n = Number(amount);
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B ${currency || 'IRR'}`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency || 'IRR'}`;
  if (n >= 1000) return `${new Intl.NumberFormat('en-US').format(Math.round(n))} ${currency || 'IRR'}`;
  return `${n} ${currency || 'IRR'}`;
};
const formatRelative = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now - d;
  const days = Math.floor(diffMs / 86400000);
  if (days === 0) {
    const hrs = Math.floor(diffMs / 3600000);
    if (hrs === 0) return 'Just now';
    return `${hrs}h ago`;
  }
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
};
const getStockState = (total) => {
  if (total === 0) return 'out';
  if (total <= 5) return 'low';
  return 'in';
};

const InventoryMonitor = () => {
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
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 380);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => { setPage(1); }, [debouncedSearch, staleFilter, stockFilter, categoryFilter, sortBy, sortOrder, limit]);

  const fetchCategories = useCallback(async () => {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/inventory/categories`, {
        headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setCategories(data.data);
    } catch { /* ignore */ }
  }, []);
  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      // stale/stock filters affect stats? stats endpoint only considers search currently — but we show valuation for current search scope
      const res = await fetch(`${API_URL}/api/admin/inventory/stats?${params}`, {
        headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch { /* ignore */ }
    finally { setStatsLoading(false); }
  }, [debouncedSearch, categoryFilter]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (staleFilter !== 'all') params.set('stale', staleFilter);
      if (stockFilter !== 'all') params.set('stockStatus', stockFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const res = await fetch(`${API_URL}/api/admin/inventory?${params}`, {
        headers: { Authorization: `Bearer ${token}` }, credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.data);
        setTotal(data.meta.total);
      } else setError(data.error || 'Failed to load inventory');
    } catch (e) { setError(e.message || 'Failed to load inventory'); }
    finally { setLoading(false); }
  }, [page, limit, debouncedSearch, staleFilter, stockFilter, categoryFilter, sortBy, sortOrder]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => { fetchStats(); }, [fetchStats]);

  const totalPages = Math.ceil(total / limit);
  const toggleSort = (col) => {
    if (sortBy === col) setSortOrder(o => o === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortOrder(col === 'updated_at' ? 'asc' : 'desc'); }
  };
  const clearFilters = () => {
    setSearch(''); setStaleFilter('all'); setStockFilter('all'); setCategoryFilter('all'); setSortBy('updated_at'); setSortOrder('asc');
  };
  const hasActiveFilters = search || staleFilter !== 'all' || stockFilter !== 'all' || categoryFilter !== 'all';

  // Accountant totals for current page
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
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inventory-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) { alert(e.message || 'Export failed'); }
    finally { setExporting(false); }
  };

  const handlePrint = () => window.print();

  return (
    <div className="min-h-screen bg-black">
      <style>{`@media print {
        header, .no-print { display: none !important; }
        body { background: white !important; }
        .print-only { display: block !important; }
        .print-card { border: 1px solid #e5e7eb !important; background: white !important; color: black !important; }
        table { font-size: 9px !important; }
        th, td { border: 1px solid #d1d5db !important; color: black !important; }
      }
      .print-only { display: none; }
      `}</style>
      <div className="no-print"><Header /></div>

      <div className="p-3 sm:p-4 md:p-6 max-w-[1600px] mx-auto pt-[72px] md:pt-24">
        {/* Print header */}
        <div className="print-only mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-xl font-bold text-black">Inventory Counting Sheet</h1>
              <p className="text-xs text-gray-600 mt-1">Generated: {new Date().toLocaleString('en-GB')} · Filters: {hasActiveFilters ? [debouncedSearch && `search="${debouncedSearch}"`, staleFilter !== 'all' && staleFilter, stockFilter !== 'all' && stockFilter, categoryFilter !== 'all' && categoryFilter].filter(Boolean).join(', ') : 'All products'}</p>
            </div>
            <div className="text-right text-xs text-gray-600">
              <p>Total products: {total}</p>
              <p>Prepared by: _________________</p>
              <p>Date: _________________</p>
            </div>
          </div>
        </div>

        {/* Title — responsive */}
        <div className="no-print flex flex-col gap-3 mb-4 sm:mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center flex-shrink-0">
                    <Warehouse className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
                  </div>
                  <h1 className="text-xl sm:text-2xl md:text-3xl font-semibold text-white tracking-tight leading-tight">Inventory Monitor</h1>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Saleor live
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs text-amber-400">
                  <Calculator className="w-3 h-3" /> Accountant-ready
                </span>
              </div>
              <p className="text-neutral-500 mt-2 text-xs sm:text-sm leading-relaxed">Direct Saleor DB — price × stock valuation, stale prioritized in red, printable counting sheet.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button onClick={() => setCountingMode(v => !v)} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium border transition-colors ${countingMode ? 'bg-amber-500/20 border-amber-500/30 text-amber-300' : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'}`}>
                <ListOrdered className="w-4 h-4" /> {countingMode ? 'Exit Counting' : 'Counting Sheet'}
              </button>
              <button onClick={handlePrint} className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs sm:text-sm text-neutral-400 hover:text-white hover:bg-white/10 transition-colors">
                <Printer className="w-4 h-4" /> <span className="hidden sm:inline">Print</span>
              </button>
              <button onClick={handleExport} disabled={exporting} className="inline-flex items-center gap-1.5 px-3 py-2 bg-indigo-500/20 border border-indigo-500/30 rounded-xl text-xs sm:text-sm text-indigo-300 hover:bg-indigo-500/30 transition-colors disabled:opacity-50">
                {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} CSV
              </button>
              <button onClick={() => { fetchProducts(); fetchStats(); }} className="p-2 bg-white/5 border border-white/10 rounded-xl text-neutral-400 hover:text-white transition-colors">
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Page totals bar — accountant key */}
          {products.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
              <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                <span className="text-xs text-neutral-500 flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5" /> Page value</span>
                <span className="text-sm font-semibold text-white">{formatCurrencyCompact(pageTotals.value, stats?.valuation?.currency || 'IRR')}</span>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                <span className="text-xs text-neutral-500">Units (page)</span>
                <span className="text-sm font-semibold text-white">{new Intl.NumberFormat('en-US').format(pageTotals.units)}</span>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5 flex items-center justify-between">
                <span className="text-xs text-neutral-500">Avg unit price</span>
                <span className="text-sm font-semibold text-white">{pageTotals.units ? formatPrice(Math.round(pageTotals.value / Math.max(1, pageTotals.units)), stats?.valuation?.currency || 'IRR') : '—'}</span>
              </div>
              <div className={`border rounded-xl px-3 py-2.5 flex items-center justify-between ${pageTotals.critical > 0 ? 'bg-red-500/10 border-red-500/20' : 'bg-emerald-500/5 border-emerald-500/20'}`}>
                <span className={`text-xs ${pageTotals.critical > 0 ? 'text-red-400' : 'text-emerald-400'}`}>Stale / Out (page)</span>
                <span className={`text-sm font-semibold ${pageTotals.critical > 0 ? 'text-red-400' : 'text-emerald-400'}`}>{pageTotals.critical} / {pageTotals.out}</span>
              </div>
            </div>
          )}
        </div>

        {/* Stats — fully responsive */}
        {stats && (
          <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2 sm:gap-3 md:gap-4 mb-4 sm:mb-6">
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <Boxes className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white flex-shrink-0" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider leading-tight">Total Products</span>
              </div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-white">{new Intl.NumberFormat('en-US').format(stats.totalProducts)}</p>
              <p className="text-xs text-neutral-600 mt-1">{new Intl.NumberFormat('en-US').format(stats.stock.totalUnits)} units</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <Calculator className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 flex-shrink-0" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Valuation</span>
              </div>
              <p className="text-sm sm:text-base md:text-lg font-semibold text-emerald-400 truncate">{formatCurrencyCompact(stats.valuation?.totalValue || 0, stats.valuation?.currency || 'IRR')}</p>
              <p className="text-xs text-neutral-600 mt-1">Price × stock</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-400 flex-shrink-0" />
                <span className="text-xs text-red-400 uppercase tracking-wider">Critical</span>
              </div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-red-400">{stats.stale.critical}</p>
              <p className="text-xs text-red-400/60 mt-1">Over 30 days stale</p>
            </div>
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 flex-shrink-0" />
                <span className="text-xs text-amber-400 uppercase tracking-wider">Warning</span>
              </div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-amber-400">{stats.stale.warning}</p>
              <p className="text-xs text-amber-400/60 mt-1">14-30 days</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-neutral-400 flex-shrink-0" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Out / Low</span>
              </div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-white">{stats.stock.outOfStock} <span className="text-sm text-neutral-500">/ {stats.stock.lowStock}</span></p>
              <p className="text-xs text-neutral-600 mt-1">Out / Low (≤5)</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <CheckCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 flex-shrink-0" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Fresh</span>
              </div>
              <p className="text-lg sm:text-xl md:text-2xl font-semibold text-emerald-400">{stats.stale.fresh}</p>
              <p className="text-xs text-neutral-600 mt-1">Updated &lt;7d</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4 col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2 mb-1.5 sm:mb-2">
                <Banknote className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-400 flex-shrink-0" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Price Range</span>
              </div>
              <p className="text-xs sm:text-sm font-semibold text-white truncate">{stats.price.min != null ? formatPrice(stats.price.min, stats.price.currency) : '—'}</p>
              <p className="text-xs text-neutral-500 mt-1 truncate">to {stats.price.max != null ? formatPrice(stats.price.max, stats.price.currency) : '—'}</p>
            </div>
          </div>
        )}
        {statsLoading && !stats && <div className="no-print flex justify-center py-6"><LoadingSpinner /></div>}

        {/* Filters — fully responsive */}
        <div className="no-print bg-white/[0.03] border border-white/10 rounded-xl p-3 sm:p-4 mb-4 sm:mb-6">
          <div className="flex flex-col gap-3">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Deep search: name, slug, SKU, category, description..."
                className="w-full pl-10 pr-10 py-2.5 sm:py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white"><X className="w-4 h-4" /></button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 sm:gap-3">
              <div className="relative">
                <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={staleFilter} onChange={e => setStaleFilter(e.target.value)} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="all">All freshness</option>
                  <option value="critical">Critical (&gt;30 days)</option>
                  <option value="warning">Warning (14-30)</option>
                  <option value="notice">Notice (7-14)</option>
                  <option value="fresh">Fresh (&lt;7)</option>
                  <option value="stale">All stale (&gt;7)</option>
                </select>
              </div>
              <div className="relative">
                <Warehouse className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={stockFilter} onChange={e => setStockFilter(e.target.value)} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="all">All stock</option>
                  <option value="out">Out of stock</option>
                  <option value="low">Low (1-5)</option>
                  <option value="in_stock">In stock</option>
                </select>
              </div>
              <div className="relative">
                <Tag className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="all">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.slug}>{c.name} ({c.product_count})</option>)}
                </select>
              </div>
              <div className="relative">
                <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select value={`${sortBy}:${sortOrder}`} onChange={e => { const [c, o] = e.target.value.split(':'); setSortBy(c); setSortOrder(o); }} className="w-full pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none">
                  <option value="updated_at:asc">Oldest first (stale priority)</option>
                  <option value="updated_at:desc">Newest first</option>
                  <option value="name:asc">Name A-Z</option>
                  <option value="name:desc">Name Z-A</option>
                  <option value="stock:desc">Stock high → low</option>
                  <option value="stock:asc">Stock low → high</option>
                  <option value="price:desc">Price high → low</option>
                  <option value="price:asc">Price low → high</option>
                </select>
              </div>
              <div className="flex gap-2">
                <select value={String(limit)} onChange={e => setLimit(parseInt(e.target.value, 10))} className="w-full px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none">
                  <option value="20">20 / page</option>
                  <option value="50">50 / page</option>
                  <option value="100">100 / page</option>
                </select>
                {hasActiveFilters && (
                  <button onClick={clearFilters} className="px-4 py-2.5 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-400 hover:bg-red-500/20 whitespace-nowrap">Clear</button>
                )}
              </div>
            </div>
          </div>
          {debouncedSearch && (
            <p className="text-xs text-neutral-500 mt-3">
              Deep search: <span className="text-white font-medium">"{debouncedSearch}"</span> · {total} results
            </p>
          )}
          <div className="flex items-center gap-1.5 sm:gap-2 mt-3 flex-wrap">
            <span className="text-xs text-neutral-600">Thresholds:</span>
            {Object.entries(STALE_META).map(([k, v]) => (
              <span key={k} className={`inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 rounded-md text-xs border ${v.bg} ${v.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${v.dot} hidden sm:inline-block`} /> <span className="hidden sm:inline">{v.label}</span><span className="sm:hidden">{v.short}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex justify-center py-12 sm:py-20"><LoadingSpinner /></div>
        ) : error ? (
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={fetchProducts} className="mt-3 text-xs text-red-300 underline">Retry</button>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 sm:py-20 bg-white/[0.02] border border-white/5 rounded-xl">
            <Package className="w-10 h-10 sm:w-12 sm:h-12 text-neutral-700 mx-auto mb-4" />
            <p className="text-neutral-500 text-sm">No products match your filters.</p>
            {hasActiveFilters && <button onClick={clearFilters} className="mt-2 text-sm text-indigo-400 hover:text-indigo-300">Clear filters</button>}
          </div>
        ) : (
          <>
            {/* Desktop/Tablet table — responsive horizontal scroll */}
            <div className={`${countingMode ? 'hidden' : 'hidden md:block'} bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden`}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[900px]">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.02]">
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider w-8">#</th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider min-w-[220px]">Product / SKU</th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider min-w-[90px]">Category</th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('price')}>
                        <span className="flex items-center justify-end gap-1">Unit Price <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('stock')}>
                        <span className="flex items-center justify-end gap-1">Stock <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-right px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider hidden xl:table-cell">Total Value</th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('updated_at')}>
                        <span className="flex items-center gap-1">Last Update <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-3 py-3 text-xs text-neutral-500 uppercase tracking-wider">Freshness</th>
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
                        <tr key={p.id} className={`border-b border-white/5 hover:bg-white/[0.04] transition-colors ${isCritical ? 'bg-red-500/[0.06]' : isWarning ? 'bg-amber-500/[0.04]' : ''}`}>
                          <td className="px-3 py-3 text-neutral-500 text-xs font-mono">{(page - 1) * limit + idx + 1}</td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {p.thumbnailUrl ? (
                                <img src={p.thumbnailUrl} alt={p.name} className="w-9 h-9 rounded-lg object-cover bg-white/5 border border-white/10 flex-shrink-0" />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0"><Package className="w-4 h-4 text-neutral-600" /></div>
                              )}
                              <div className="min-w-0">
                                <p className="text-white font-medium truncate max-w-[220px] sm:max-w-[240px]" title={p.name}>{p.name}</p>
                                <p className="text-xs text-indigo-300 font-mono truncate max-w-[220px]">{skuText}</p>
                                <p className="text-xs text-neutral-600 font-mono truncate max-w-[220px] hidden sm:block">{p.slug}</p>
                                <span className="inline-flex items-center gap-1 text-xs text-neutral-600 sm:hidden"><Layers className="w-3 h-3" /> {p.variantCount} variants</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            {p.category ? <span className="inline-flex px-2 py-0.5 rounded text-xs bg-white/5 border border-white/10 text-neutral-400 max-w-[120px] truncate">{p.category.name}</span> : <span className="text-neutral-700 text-xs">—</span>}
                            <div className="text-xs text-neutral-600 mt-1">{p.variantCount} var</div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            {p.price.min != null ? (
                              <div>
                                <p className="text-white font-medium whitespace-nowrap text-xs sm:text-sm">{formatPrice(p.price.min, p.price.currency)}</p>
                                {p.price.min !== p.price.max && p.price.max != null && <p className="text-xs text-neutral-500 whitespace-nowrap">to {formatPrice(p.price.max, p.price.currency)}</p>}
                                {p.price.hasDiscount && <span className="inline-flex items-center gap-1 text-xs text-emerald-400"><TrendingDown className="w-3 h-3" /> Disc.</span>}
                              </div>
                            ) : <span className="text-neutral-600 text-xs">—</span>}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <div className="flex flex-col items-end gap-1">
                              <span className="text-white font-medium text-sm">{new Intl.NumberFormat('en-US').format(p.totalStock)}</span>
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-medium border ${sm.bg} ${sm.color}`}>{sm.label}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right hidden xl:table-cell">
                            <span className="text-white font-medium text-sm whitespace-nowrap">{p.inventoryValue != null && p.inventoryValue > 0 ? formatPrice(Math.round(p.inventoryValue), p.price.currency) : '—'}</span>
                            {p.totalStock > 0 && p.price.min != null && <p className="text-xs text-neutral-600">{p.totalStock} × {formatPrice(p.price.min, p.price.currency)}</p>}
                          </td>
                          <td className="px-3 py-3">
                            <div>
                              <p className={`text-xs sm:text-sm font-medium whitespace-nowrap ${isCritical ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white'}`}>{formatRelative(p.updatedAt)}</p>
                              <p className="text-xs text-neutral-500 whitespace-nowrap hidden sm:block">{p.updatedAt ? new Date(p.updatedAt).toLocaleDateString('en-GB') : '—'}</p>
                              <p className="text-xs text-neutral-600">{p.daysSinceUpdate}d</p>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${st.bg} ${st.color}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${st.dot} hidden sm:inline-block`} /> {st.short}
                            </span>
                            {isCritical && <p className="text-xs text-red-400/70 mt-1 hidden sm:flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Stale</p>}
                          </td>
                          <td className="px-3 py-3 text-right no-print">
                            <button onClick={() => setSelected(p)} className="p-1.5 text-neutral-500 hover:text-white rounded-lg hover:bg-white/5"><Eye className="w-4 h-4" /></button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {/* Footer totals */}
                  <tfoot>
                    <tr className="border-t-2 border-white/20 bg-white/[0.04] font-medium">
                      <td colSpan={4} className="px-3 py-3 text-right text-xs text-neutral-400 uppercase tracking-wider">Page totals:</td>
                      <td className="px-3 py-3 text-right text-white">{new Intl.NumberFormat('en-US').format(pageTotals.units)} units</td>
                      <td className="px-3 py-3 text-right text-white hidden xl:table-cell">{formatPrice(Math.round(pageTotals.value), stats?.valuation?.currency || 'IRR')}</td>
                      <td colSpan={3} className="px-3 py-3 text-xs text-neutral-500">of {new Intl.NumberFormat('en-US').format(stats?.stock?.totalUnits || 0)} total · {formatCurrencyCompact(stats?.valuation?.totalValue || 0, stats?.valuation?.currency)} overall</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Counting sheet table (print + toggled mode) — accountant favorite */}
            {countingMode && (
              <div className="bg-white border border-gray-300 rounded-xl overflow-hidden text-black">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs min-w-[800px]">
                    <thead>
                      <tr className="bg-gray-100 border-b border-gray-300">
                        <th className="text-left px-2 py-2 border-r border-gray-300 w-8">#</th>
                        <th className="text-left px-2 py-2 border-r border-gray-300 min-w-[180px]">Product / SKU</th>
                        <th className="text-left px-2 py-2 border-r border-gray-300">Category</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300">Unit Price</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300">System</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300 bg-amber-50">Counted *</th>
                        <th className="text-right px-2 py-2 border-r border-gray-300 bg-amber-50">Diff *</th>
                        <th className="text-right px-2 py-2">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.map((p, idx) => (
                        <tr key={p.id} className={`border-b border-gray-200 ${p.staleness === 'critical' ? 'bg-red-50' : ''}`}>
                          <td className="px-2 py-2 border-r border-gray-200 font-mono">{(page - 1) * limit + idx + 1}</td>
                          <td className="px-2 py-2 border-r border-gray-200">
                            <div className="font-medium truncate max-w-[200px] text-black">{p.name}</div>
                            <div className="font-mono text-gray-600 text-xs truncate max-w-[200px]">{p.variants?.[0]?.sku || p.slug}</div>
                          </td>
                          <td className="px-2 py-2 border-r border-gray-200">{p.category?.name || '—'}</td>
                          <td className="px-2 py-2 border-r border-gray-200 text-right font-mono">{p.price.min != null ? Math.round(p.price.min).toLocaleString('en-US') : '—'}</td>
                          <td className="px-2 py-2 border-r border-gray-200 text-right font-bold">{p.totalStock}</td>
                          <td className="px-2 py-2 border-r border-gray-200 bg-amber-50 border border-dashed border-amber-300 min-w-[70px]"></td>
                          <td className="px-2 py-2 border-r border-gray-200 bg-amber-50"></td>
                          <td className="px-2 py-2 text-right font-mono">{p.inventoryValue ? Math.round(p.inventoryValue).toLocaleString('en-US') : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gray-100 font-bold border-t-2 border-gray-400">
                        <td colSpan={4} className="px-2 py-2 text-right">Totals:</td>
                        <td className="px-2 py-2 text-right">{pageTotals.units}</td>
                        <td className="px-2 py-2 bg-amber-100"></td>
                        <td className="px-2 py-2 bg-amber-100"></td>
                        <td className="px-2 py-2 text-right">{Math.round(pageTotals.value).toLocaleString('en-US')}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <p className="text-xs text-gray-500 p-3">* Fill Counted column in warehouse, Diff = Counted − System. Signature: ______________________</p>
                <div className="flex justify-end gap-2 p-3 border-t border-gray-200 no-print">
                  <button onClick={handlePrint} className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white rounded-xl text-sm"> <Printer className="w-4 h-4" /> Print sheet</button>
                  <button onClick={handleExport} className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-xl text-sm"> <FileSpreadsheet className="w-4 h-4" /> Export CSV</button>
                </div>
              </div>
            )}

            {/* Mobile cards — fully responsive, accountant fields */}
            <div className={`${countingMode ? 'hidden' : 'md:hidden'} space-y-2 sm:space-y-3`}>
              {products.map((p, idx) => {
                const st = STALE_META[p.staleness] || STALE_META.fresh;
                const stockState = getStockState(p.totalStock);
                const sm = STOCK_META[stockState];
                const isCritical = p.staleness === 'critical';
                const skuText = p.variants?.[0]?.sku || '—';
                return (
                  <button key={p.id} onClick={() => setSelected(p)} className={`w-full text-left rounded-xl p-3 sm:p-4 border transition-colors ${isCritical ? 'bg-red-500/10 border-red-500/30' : p.staleness === 'warning' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.05]'}`}>
                    <div className="flex items-start gap-3">
                      {p.thumbnailUrl ? (
                        <img src={p.thumbnailUrl} alt={p.name} className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg object-cover bg-white/5 border border-white/10 flex-shrink-0" />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0"><Package className="w-5 h-5 text-neutral-600" /></div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-white font-medium text-sm sm:text-base truncate pr-2 leading-tight">{p.name}</p>
                          <span className="text-xs font-mono text-neutral-500 flex-shrink-0">#{(page - 1) * limit + idx + 1}</span>
                        </div>
                        <p className="text-xs font-mono text-indigo-300 truncate mt-0.5"><Hash className="w-3 h-3 inline-block mr-1" />{skuText}</p>
                        <p className="text-xs text-neutral-600 font-mono truncate">{p.slug}</p>
                        <div className="flex items-center gap-1.5 sm:gap-2 mt-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${st.bg} ${st.color}`}><span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} /> {st.short}</span>
                          <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${sm.bg} ${sm.color}`}>{p.totalStock} u</span>
                          {p.category && <span className="inline-flex px-1.5 py-0.5 rounded text-xs bg-white/5 border border-white/10 text-neutral-500 truncate max-w-[90px]">{p.category.name}</span>}
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-600 flex-shrink-0 mt-2" />
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-3 pt-3 border-t border-white/5">
                      <div className="min-w-0">
                        <p className="text-xs text-neutral-500 uppercase tracking-wider flex items-center gap-1"><Banknote className="w-3 h-3" /> Price</p>
                        <p className="text-xs sm:text-sm text-white font-medium truncate mt-1">{p.price.min != null ? formatPrice(p.price.min, p.price.currency) : '—'}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Stock</p>
                        <p className="text-sm sm:text-base text-white font-bold mt-1">{p.totalStock}</p>
                      </div>
                      <div className="text-right min-w-0">
                        <p className="text-xs text-neutral-500 uppercase tracking-wider flex items-center justify-end gap-1"><Calculator className="w-3 h-3" /> Value</p>
                        <p className="text-xs sm:text-sm text-emerald-400 font-medium truncate mt-1">{p.inventoryValue ? formatPrice(Math.round(p.inventoryValue), p.price.currency) : '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                      <span className="text-xs text-neutral-500 flex items-center gap-1"><Calendar className="w-3 h-3" /> {formatRelative(p.updatedAt)} · {p.daysSinceUpdate}d</span>
                      <span className="text-xs text-neutral-600">{p.variants?.length || 0} variants</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Pagination — responsive */}
            {totalPages > 1 && (
              <div className="no-print flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 sm:mt-6">
                <p className="text-xs text-neutral-500 order-2 sm:order-1">Showing {(page - 1) * limit + 1}-{Math.min(page * limit, total)} of {new Intl.NumberFormat('en-US').format(total)} · Page {page}/{totalPages}</p>
                <div className="flex items-center gap-2 order-1 sm:order-2 w-full sm:w-auto justify-center">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronLeft className="w-4 h-4" /> Prev
                  </button>
                  <span className="hidden sm:inline-flex items-center px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-xs text-neutral-400">Page {page} of {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white disabled:opacity-30">
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Print-only table дублируется via CSS — actual visible table will be printed via @media print */}
            <div className="print-only mt-6">
              <p className="text-xs text-gray-500 mb-2">Full data: {total} products · Printed {new Date().toLocaleString()} · Stale priority: critical red first</p>
            </div>
          </>
        )}

        {/* Detail modal — responsive sheet */}
        {selected && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setSelected(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[90vh] sm:max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3 p-4 sm:p-6 border-b border-white/10 sticky top-0 bg-neutral-900 z-10">
                <div className="flex gap-3 min-w-0 flex-1">
                  {selected.thumbnailUrl ? (
                    <img src={selected.thumbnailUrl} alt={selected.name} className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover bg-white/5 border border-white/10 flex-shrink-0" />
                  ) : (
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0"><Package className="w-6 h-6 text-neutral-600" /></div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-lg font-semibold text-white leading-tight line-clamp-2">{selected.name}</h2>
                    <p className="text-xs font-mono text-indigo-300 truncate mt-1">{selected.variants?.[0]?.sku || selected.slug}</p>
                    <p className="text-xs text-neutral-500 font-mono truncate hidden sm:block">{selected.slug}</p>
                    {selected.category && <p className="text-xs text-neutral-400 mt-1 truncate">{selected.category.name} · {selected.category.slug}</p>}
                  </div>
                </div>
                <button onClick={() => setSelected(null)} className="text-neutral-500 hover:text-white flex-shrink-0 p-1"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-4 sm:p-6 space-y-4 sm:space-y-6">
                {(() => {
                  const st = STALE_META[selected.staleness];
                  const isStale = selected.staleness !== 'fresh';
                  return (
                    <div className={`rounded-xl border p-3 sm:p-4 flex items-start gap-3 ${isStale ? (selected.staleness === 'critical' ? 'bg-red-500/10 border-red-500/30' : 'bg-amber-500/10 border-amber-500/30') : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isStale ? 'bg-red-500/20' : 'bg-emerald-500/20'}`}>
                        {isStale ? <AlertTriangle className={`w-4 h-4 ${selected.staleness === 'critical' ? 'text-red-400' : 'text-amber-400'}`} /> : <CheckCircle className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${st.color}`}>{st.label} — {selected.daysSinceUpdate} days</p>
                        <p className="text-xs text-neutral-500 mt-1 break-words">Updated: {selected.updatedAt ? new Date(selected.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</p>
                        {isStale && <p className="text-xs text-neutral-400 mt-1">Stale — prioritized at top of list for accountant review.</p>}
                      </div>
                    </div>
                  );
                })()}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Banknote className="w-3.5 h-3.5" /> Unit Price</p>
                    {selected.price.min != null ? (
                      <>
                        <p className="text-white font-semibold text-sm sm:text-base whitespace-nowrap">{selected.price.min === selected.price.max ? formatPrice(selected.price.min, selected.price.currency) : `${formatPrice(selected.price.min, selected.price.currency)} — ${formatPrice(selected.price.max, selected.price.currency)}`}</p>
                        <p className="text-xs text-neutral-600 mt-1">{selected.price.currency}</p>
                      </>
                    ) : <p className="text-neutral-500 text-sm">No price</p>}
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Warehouse className="w-3.5 h-3.5" /> Stock</p>
                    <p className="text-white font-semibold text-lg sm:text-xl">{new Intl.NumberFormat('en-US').format(selected.totalStock)} <span className="text-xs font-normal text-neutral-500">units</span></p>
                    <p className="text-xs text-emerald-400 mt-1">Value: {formatPrice(Math.round(selected.inventoryValue || 0), selected.price.currency)}</p>
                  </div>
                </div>
                {selected.warehouses?.length > 0 && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Warehouse className="w-4 h-4 text-neutral-500" /> Warehouses ({selected.warehouses.length})</h3>
                    <div className="space-y-2">
                      {selected.warehouses.map(w => (
                        <div key={w.warehouseId} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0 gap-3">
                          <span className="text-sm text-white truncate">{w.warehouseName || w.warehouseSlug || w.warehouseId}</span>
                          <span className="text-xs font-mono text-neutral-400 flex-shrink-0">{w.available ?? w.quantity} available <span className="text-neutral-600">({w.quantity} total, {w.allocated} alloc.)</span></span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selected.variants?.length > 0 && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2"><Layers className="w-4 h-4 text-neutral-500" /> Variants ({selected.variants.length})</h3>
                    <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                      {selected.variants.map(v => (
                        <div key={v.id} className="flex items-start justify-between py-2.5 border-b border-white/5 last:border-0 gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm text-white truncate">{v.name || v.sku || v.id}</p>
                            {v.sku && <p className="text-xs text-indigo-300 font-mono">SKU: {v.sku}</p>}
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-sm text-white font-medium whitespace-nowrap">{v.price != null ? formatPrice(v.price, v.currency) : '—'}</p>
                            <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${v.quantityAvailable === 0 ? 'bg-red-500/10 border-red-500/20 text-red-400' : v.quantityAvailable <= 5 ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'}`}>{v.quantityAvailable} avail.</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {selected.description && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3 sm:p-4">
                    <h3 className="text-sm font-medium text-white mb-2">Description</h3>
                    <p className="text-sm text-neutral-400 leading-relaxed line-clamp-6">{selected.description}</p>
                  </div>
                )}
                <div className="text-xs text-neutral-600 space-y-1 font-mono break-all">
                  <p>ID: <span className="text-neutral-400">{selected.id}</span></p>
                  <p>Slug: <span className="text-neutral-400">{selected.slug}</span></p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default InventoryMonitor;
