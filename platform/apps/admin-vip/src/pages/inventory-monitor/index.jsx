import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAccessToken } from 'services/authStore';
import {
  Search, Package, AlertTriangle, Clock, RefreshCw, ChevronLeft, ChevronRight,
  ArrowUpDown, Warehouse, Banknote, TrendingDown, X, Eye, Layers, Timer, Filter,
  AlertCircle, CheckCircle, Boxes,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

// thresholds must match backend
const STALE_META = {
  critical: { label: 'Critical (>30d)', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500', row: 'bg-red-500/[0.04] border-red-500/20' },
  warning: { label: 'Warning (14-30d)', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30', dot: 'bg-amber-500', row: 'bg-amber-500/[0.04] border-amber-500/20' },
  notice: { label: 'Notice (7-14d)', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500', row: 'bg-yellow-500/[0.04] border-yellow-500/20' },
  fresh: { label: 'Fresh (<7d)', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', dot: 'bg-emerald-500', row: '' },
};

const STOCK_META = {
  out: { label: 'Out of stock', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
  low: { label: 'Low (1-5)', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/20' },
  in: { label: 'In stock', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
};

const formatPrice = (amount, currency) => {
  if (amount == null) return '—';
  const n = Number(amount);
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n)} ${currency || 'IRR'}`;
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
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months > 1 ? 's' : ''} ago`;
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
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState(null);

  // filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [staleFilter, setStaleFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated_at');
  const [sortOrder, setSortOrder] = useState('asc'); // stale-first = oldest first
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const LIMIT = 20;

  // debounce search (deep search)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 380);
    return () => clearTimeout(t);
  }, [search]);

  // reset page when filters change
  useEffect(() => { setPage(1); }, [debouncedSearch, staleFilter, stockFilter, sortBy, sortOrder]);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      const res = await fetch(`${API_URL}/api/admin/inventory/stats?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch { /* ignore */ }
    finally { setStatsLoading(false); }
  }, [debouncedSearch]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams({
        page: String(page),
        limit: String(LIMIT),
        sortBy,
        sortOrder,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (staleFilter !== 'all') params.set('stale', staleFilter);
      if (stockFilter !== 'all') params.set('stockStatus', stockFilter);

      const res = await fetch(`${API_URL}/api/admin/inventory?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setProducts(data.data);
        setTotal(data.meta.total);
      } else {
        setError(data.error || 'Failed to load inventory');
      }
    } catch (e) {
      setError(e.message || 'Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, staleFilter, stockFilter, sortBy, sortOrder]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);
  useEffect(() => { fetchStats(); }, [fetchStats]);

  const totalPages = Math.ceil(total / LIMIT);

  const toggleSort = (col) => {
    if (sortBy === col) setSortOrder(o => o === 'asc' ? 'desc' : 'asc');
    else { setSortBy(col); setSortOrder(col === 'updated_at' ? 'asc' : 'desc'); }
  };

  const clearFilters = () => {
    setSearch('');
    setStaleFilter('all');
    setStockFilter('all');
    setSortBy('updated_at');
    setSortOrder('asc');
  };

  const hasActiveFilters = search || staleFilter !== 'all' || stockFilter !== 'all';

  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="p-6 max-w-[1500px] mx-auto pt-24">
        {/* Title */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <Warehouse className="w-7 h-7 text-indigo-400" />
              <h1 className="text-3xl font-semibold text-white tracking-tight">Inventory Monitor</h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-neutral-500">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Saleor live
              </span>
            </div>
            <p className="text-neutral-500 mt-1 text-sm ml-10">Direct Saleor DB query — price, stock, last update. Stale items are prioritized in red.</p>
          </div>
          <button
            onClick={() => { fetchProducts(); fetchStats(); }}
            className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Boxes className="w-4 h-4 text-white" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Total Products</span>
              </div>
              <p className="text-2xl font-semibold text-white">{stats.totalProducts}</p>
              <p className="text-xs text-neutral-600 mt-1">{stats.stock.totalUnits} units total</p>
            </div>
            <div className="bg-red-500/5 border border-red-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <span className="text-xs text-red-400 uppercase tracking-wider">Critical (&gt;30d)</span>
              </div>
              <p className="text-2xl font-semibold text-red-400">{stats.stale.critical}</p>
              <p className="text-xs text-red-400/60 mt-1">Needs update urgently</p>
            </div>
            <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Timer className="w-4 h-4 text-amber-400" />
                <span className="text-xs text-amber-400 uppercase tracking-wider">Warning (14-30d)</span>
              </div>
              <p className="text-2xl font-semibold text-amber-400">{stats.stale.warning}</p>
              <p className="text-xs text-amber-400/60 mt-1">Should review soon</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Package className="w-4 h-4 text-neutral-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Out of Stock</span>
              </div>
              <p className="text-2xl font-semibold text-white">{stats.stock.outOfStock}</p>
              <p className="text-xs text-neutral-600 mt-1">{stats.stock.lowStock} low stock</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Fresh (&lt;7d)</span>
              </div>
              <p className="text-2xl font-semibold text-emerald-400">{stats.stale.fresh}</p>
              <p className="text-xs text-neutral-600 mt-1">Recently updated</p>
            </div>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Banknote className="w-4 h-4 text-purple-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Price Range</span>
              </div>
              <p className="text-sm font-semibold text-white truncate">
                {stats.price.min != null ? formatPrice(stats.price.min, stats.price.currency) : '—'}
              </p>
              <p className="text-xs text-neutral-500 mt-1">to {stats.price.max != null ? formatPrice(stats.price.max, stats.price.currency) : '—'}</p>
            </div>
          </div>
        )}
        {statsLoading && !stats && (
          <div className="flex justify-center py-6"><LoadingSpinner /></div>
        )}

        {/* Filters — deep search */}
        <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 mb-6">
          <div className="flex flex-col lg:flex-row items-stretch gap-3">
            {/* Deep search input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Deep search: name, slug, SKU, category, description..."
                className="w-full pl-10 pr-10 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select
                  value={staleFilter}
                  onChange={e => setStaleFilter(e.target.value)}
                  className="pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none"
                >
                  <option value="all">All freshness</option>
                  <option value="critical">Critical (&gt;30 days)</option>
                  <option value="warning">Warning (14-30 days)</option>
                  <option value="notice">Notice (7-14 days)</option>
                  <option value="fresh">Fresh (&lt;7 days)</option>
                  <option value="stale">All stale (&gt;7 days)</option>
                </select>
              </div>

              <div className="relative">
                <Warehouse className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select
                  value={stockFilter}
                  onChange={e => setStockFilter(e.target.value)}
                  className="pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none"
                >
                  <option value="all">All stock</option>
                  <option value="out">Out of stock</option>
                  <option value="low">Low (1-5)</option>
                  <option value="in_stock">In stock</option>
                </select>
              </div>

              <div className="relative">
                <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-600 pointer-events-none" />
                <select
                  value={`${sortBy}:${sortOrder}`}
                  onChange={e => { const [c, o] = e.target.value.split(':'); setSortBy(c); setSortOrder(o); }}
                  className="pl-8 pr-8 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none appearance-none"
                >
                  <option value="updated_at:asc">Oldest update first (stale priority)</option>
                  <option value="updated_at:desc">Newest update first</option>
                  <option value="name:asc">Name A-Z</option>
                  <option value="name:desc">Name Z-A</option>
                  <option value="stock:desc">Stock high to low</option>
                  <option value="stock:asc">Stock low to high</option>
                  <option value="price:desc">Price high to low</option>
                  <option value="price:asc">Price low to high</option>
                </select>
              </div>

              {hasActiveFilters && (
                <button onClick={clearFilters} className="px-3 py-2.5 text-xs text-neutral-500 hover:text-white transition-colors">
                  Clear
                </button>
              )}
            </div>
          </div>
          {debouncedSearch && (
            <p className="text-xs text-neutral-500 mt-3">
              Deep search active for <span className="text-white font-medium">"{debouncedSearch}"</span> — matching name, slug, SKU, category, description · {total} results
            </p>
          )}
          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span className="text-xs text-neutral-600">Stale thresholds:</span>
            {Object.entries(STALE_META).map(([k, v]) => (
              <span key={k} className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs border ${v.bg} ${v.color}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${v.dot}`} /> {v.label}
              </span>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner /></div>
        ) : error ? (
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={fetchProducts} className="mt-3 text-xs text-red-300 underline">Retry</button>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 bg-white/[0.02] border border-white/5 rounded-xl">
            <Package className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
            <p className="text-neutral-500">No products match your search.</p>
            {hasActiveFilters && <button onClick={clearFilters} className="mt-2 text-sm text-indigo-400 hover:text-indigo-300">Clear filters</button>}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.02]">
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Product</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('price')}>
                        <span className="flex items-center gap-1">Price <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('stock')}>
                        <span className="flex items-center gap-1">Stock <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('updated_at')}>
                        <span className="flex items-center gap-1">Last Update <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Freshness</th>
                      <th className="text-right px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map(p => {
                      const st = STALE_META[p.staleness] || STALE_META.fresh;
                      const stockState = getStockState(p.totalStock);
                      const sm = STOCK_META[stockState];
                      const isCritical = p.staleness === 'critical';
                      const isWarning = p.staleness === 'warning';
                      return (
                        <tr
                          key={p.id}
                          className={`border-b border-white/5 hover:bg-white/[0.04] transition-colors ${isCritical ? 'bg-red-500/[0.06]' : isWarning ? 'bg-amber-500/[0.04]' : ''}`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {p.thumbnailUrl ? (
                                <img src={p.thumbnailUrl} alt={p.name} className="w-10 h-10 rounded-lg object-cover bg-white/5 border border-white/10 flex-shrink-0" />
                              ) : (
                                <div className="w-10 h-10 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                                  <Package className="w-5 h-5 text-neutral-600" />
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-white font-medium truncate max-w-[260px]">{p.name}</p>
                                <p className="text-xs text-neutral-500 font-mono truncate max-w-[260px]">{p.slug}</p>
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  {p.category && (
                                    <span className="inline-flex px-1.5 py-0.5 rounded text-xs bg-white/5 border border-white/10 text-neutral-400">{p.category.name}</span>
                                  )}
                                  <span className="inline-flex items-center gap-1 text-xs text-neutral-600">
                                    <Layers className="w-3 h-3" /> {p.variantCount} variant{p.variantCount !== 1 ? 's' : ''}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {p.price.min != null ? (
                              <div>
                                <p className="text-white font-medium whitespace-nowrap">
                                  {p.price.min === p.price.max
                                    ? formatPrice(p.price.min, p.price.currency)
                                    : `${formatPrice(p.price.min, p.price.currency)} — ${formatPrice(p.price.max, p.price.currency)}`}
                                </p>
                                {p.price.hasDiscount && (
                                  <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                                    <TrendingDown className="w-3 h-3" /> Discounted
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-neutral-600 text-xs">No channel price</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1">
                              <span className="text-white font-medium">{p.totalStock} units</span>
                              <span className={`inline-flex w-fit items-center px-2 py-0.5 rounded-md text-xs font-medium border ${sm.bg} ${sm.color}`}>
                                {sm.label}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div>
                              <p className={`text-sm font-medium ${isCritical ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white'}`}>
                                {formatRelative(p.updatedAt)}
                              </p>
                              <p className="text-xs text-neutral-500">{p.updatedAt ? new Date(p.updatedAt).toLocaleString('en-GB') : '—'}</p>
                              <p className="text-xs text-neutral-600">{p.daysSinceUpdate}d ago</p>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${st.bg} ${st.color}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                              {st.label}
                            </span>
                            {isCritical && (
                              <p className="text-xs text-red-400/70 mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> Stale — needs update
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => setSelected(p)}
                              className="p-1.5 text-neutral-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
                              title="View details"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile cards — critical first naturally due to sort */}
            <div className="lg:hidden space-y-3">
              {products.map(p => {
                const st = STALE_META[p.staleness] || STALE_META.fresh;
                const stockState = getStockState(p.totalStock);
                const sm = STOCK_META[stockState];
                const isCritical = p.staleness === 'critical';
                return (
                  <button
                    key={p.id}
                    onClick={() => setSelected(p)}
                    className={`w-full text-left rounded-xl p-4 border transition-colors text-left ${isCritical ? 'bg-red-500/10 border-red-500/30' : p.staleness === 'warning' ? 'bg-amber-500/5 border-amber-500/20' : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.05]'}`}
                  >
                    <div className="flex items-start gap-3">
                      {p.thumbnailUrl ? (
                        <img src={p.thumbnailUrl} alt={p.name} className="w-12 h-12 rounded-lg object-cover bg-white/5 border border-white/10 flex-shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                          <Package className="w-6 h-6 text-neutral-600" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-medium truncate pr-2">{p.name}</p>
                        <p className="text-xs text-neutral-500 font-mono truncate">{p.slug}</p>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${st.bg} ${st.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} /> {st.label}
                          </span>
                          <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${sm.bg} ${sm.color}`}>
                            {p.totalStock} units
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-600 flex-shrink-0 mt-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-white/5">
                      <div>
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Price</p>
                        <p className="text-sm text-white font-medium truncate">
                          {p.price.min != null ? formatPrice(p.price.min, p.price.currency) : '—'}
                          {p.price.min !== p.price.max && p.price.max != null ? ` — ${formatPrice(p.price.max, p.price.currency)}` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Last update</p>
                        <p className={`text-sm font-medium ${isCritical ? 'text-red-400' : 'text-white'}`}>{formatRelative(p.updatedAt)}</p>
                        <p className="text-xs text-neutral-600">{p.daysSinceUpdate}d ago</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-3 mt-6">
                <p className="text-xs text-neutral-500">
                  Showing {(page - 1) * LIMIT + 1}-{Math.min(page * LIMIT, total)} of {total}
                </p>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-2 bg-white/5 border border-white/10 rounded-lg text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-neutral-500">Page {page} of {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-2 bg-white/5 border border-white/10 rounded-lg text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Detail modal */}
        {selected && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3 p-6 border-b border-white/10 sticky top-0 bg-neutral-900 z-10">
                <div className="flex gap-3 min-w-0">
                  {selected.thumbnailUrl ? (
                    <img src={selected.thumbnailUrl} alt={selected.name} className="w-14 h-14 rounded-xl object-cover bg-white/5 border border-white/10 flex-shrink-0" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0">
                      <Package className="w-7 h-7 text-neutral-600" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-white truncate">{selected.name}</h2>
                    <p className="text-xs text-neutral-500 font-mono truncate">{selected.slug}</p>
                    {selected.category && <p className="text-xs text-neutral-400 mt-1">{selected.category.name} · {selected.category.slug}</p>}
                  </div>
                </div>
                <button onClick={() => setSelected(null)} className="text-neutral-500 hover:text-white flex-shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Staleness banner */}
                {(() => {
                  const st = STALE_META[selected.staleness];
                  const isStale = selected.staleness !== 'fresh';
                  return (
                    <div className={`rounded-xl border p-4 flex items-start gap-3 ${isStale ? (selected.staleness === 'critical' ? 'bg-red-500/10 border-red-500/30' : 'bg-amber-500/10 border-amber-500/30') : 'bg-emerald-500/10 border-emerald-500/30'}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isStale ? 'bg-red-500/20' : 'bg-emerald-500/20'}`}>
                        {isStale ? <AlertTriangle className={`w-4 h-4 ${selected.staleness === 'critical' ? 'text-red-400' : 'text-amber-400'}`} /> : <CheckCircle className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <div>
                        <p className={`text-sm font-medium ${st.color}`}>{st.label} — {selected.daysSinceUpdate} days since last update</p>
                        <p className="text-xs text-neutral-500 mt-1">
                          Last updated: {selected.updatedAt ? new Date(selected.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '—'} · Created: {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : '—'}
                        </p>
                        {isStale && <p className="text-xs text-neutral-400 mt-1">This product has not been updated for a long time and is prioritized at the top of the list.</p>}
                      </div>
                    </div>
                  );
                })()}

                {/* Price + Stock */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Banknote className="w-3.5 h-3.5" /> Price</p>
                    {selected.price.min != null ? (
                      <>
                        <p className="text-white font-semibold">
                          {selected.price.min === selected.price.max
                            ? formatPrice(selected.price.min, selected.price.currency)
                            : `${formatPrice(selected.price.min, selected.price.currency)} — ${formatPrice(selected.price.max, selected.price.currency)}`}
                        </p>
                        {selected.price.hasDiscount && <p className="text-xs text-emerald-400 mt-1">Discounted price active</p>}
                        <p className="text-xs text-neutral-600 mt-1">Currency: {selected.price.currency}</p>
                      </>
                    ) : (
                      <p className="text-neutral-500 text-sm">No price in this channel</p>
                    )}
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                    <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5"><Warehouse className="w-3.5 h-3.5" /> Stock</p>
                    <p className="text-white font-semibold text-lg">{selected.totalStock} units</p>
                    <p className="text-xs text-neutral-500 mt-1">{selected.variantCount} variant{selected.variantCount !== 1 ? 's' : ''} total</p>
                  </div>
                </div>

                {/* Variants */}
                {selected.variants?.length > 0 && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                    <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-neutral-500" /> Variants ({selected.variants.length})
                    </h3>
                    <div className="space-y-2">
                      {selected.variants.map(v => (
                        <div key={v.id} className="flex items-center justify-between py-2.5 border-b border-white/5 last:border-0 gap-3">
                          <div className="min-w-0">
                            <p className="text-sm text-white truncate">{v.name || v.sku || v.id}</p>
                            {v.sku && <p className="text-xs text-neutral-600 font-mono">SKU: {v.sku}</p>}
                            {v.updatedAt && <p className="text-xs text-neutral-600">{new Date(v.updatedAt).toLocaleDateString()}</p>}
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="text-sm text-white font-medium whitespace-nowrap">{v.price != null ? formatPrice(v.price, v.currency) : '—'}</p>
                            <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium border ${v.quantityAvailable === 0 ? 'bg-red-500/10 border-red-500/20 text-red-400' : v.quantityAvailable <= 5 ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'}`}>
                              {v.quantityAvailable} available
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selected.description && (
                  <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                    <h3 className="text-sm font-medium text-white mb-2">Description</h3>
                    <p className="text-sm text-neutral-400 line-clamp-6">{selected.description}</p>
                  </div>
                )}

                <div className="text-xs text-neutral-600 space-y-1">
                  <p>Product ID: <span className="text-neutral-400 font-mono">{selected.id}</span></p>
                  <p>Slug: <span className="text-neutral-400 font-mono">{selected.slug}</span></p>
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
