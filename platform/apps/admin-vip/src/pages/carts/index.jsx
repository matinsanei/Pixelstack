import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAccessToken } from 'services/authStore';
import {
  Search, ShoppingCart, Users, UserCheck, Trash2, AlertTriangle,
  ChevronLeft, ChevronRight, Package, Clock, X, Eye, Ban,
  DollarSign, Activity, ArrowUpDown, Filter, ShoppingCartIcon,
  AlertCircle, Clock3, Weight, CreditCard,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || 'http://api.pixelstack.cloud';

const HEALTH_CONFIG = {
  active:   { label: 'Active',    color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
  guest:    { label: 'Guest',     color: 'text-orange-400 bg-orange-400/10 border-orange-400/20' },
  stale:    { label: 'Stale',     color: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
  abandoned:{ label: 'Abandoned', color: 'text-red-400 bg-red-400/10 border-red-400/20' },
  heavy:    { label: 'Heavy',     color: 'text-purple-400 bg-purple-400/10 border-purple-400/20' },
};

const PAYMENT_STATUS_CONFIG = {
  unpaid:          { label: 'Unpaid',          color: 'text-red-400 bg-red-400/10 border-red-400/20' },
  partially_paid:  { label: 'Partial',         color: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
  paid:            { label: 'Paid',            color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
  refunded:        { label: 'Refunded',        color: 'text-neutral-400 bg-neutral-400/10 border-neutral-400/20' },
};

const Carts = () => {
  const [carts, setCarts] = useState([]);
  const [stats, setStats] = useState(null);
  const [paymentIssues, setPaymentIssues] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedCart, setSelectedCart] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const LIMIT = 20;

  const fetchCarts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams({ limit: LIMIT, offset: (page - 1) * LIMIT });
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (activeTab !== 'all') params.set('status', activeTab);
      if (search) params.set('search', search);

      const res = await fetch(`${API_URL}/api/admin/carts?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setCarts(data.data);
        setTotal(data.total);
      }
    } catch {
      setError('Failed to load carts.');
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, activeTab, search]);

  const fetchStats = useCallback(async () => {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/carts/stats/overview`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch { /* ignore */ }
  }, []);

  const fetchPaymentIssues = useCallback(async () => {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/carts/payment-issues?limit=10`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setPaymentIssues(data.data);
    } catch { /* ignore */ }
  }, []);

  const fetchCartDetail = async (id) => {
    setDetailLoading(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/carts/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setSelectedCart(data.data);
    } catch { /* ignore */ }
    finally { setDetailLoading(false); }
  };

  const handleDeleteCart = async (id) => {
    if (!confirm('Delete this cart?')) return;
    try {
      const token = getAccessToken();
      await fetch(`${API_URL}/api/admin/carts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      fetchCarts();
      fetchStats();
    } catch { /* ignore */ }
  };

  useEffect(() => { fetchCarts(); }, [fetchCarts]);
  useEffect(() => { fetchStats(); }, [fetchStats]);
  useEffect(() => { fetchPaymentIssues(); }, [fetchPaymentIssues]);

  const totalPages = Math.ceil(total / LIMIT);

  const tabs = [
    { key: 'all',       label: 'All Carts',     icon: ShoppingCart },
    { key: 'abandoned', label: 'Abandoned',      icon: Ban },
    { key: 'stale',     label: 'Stale',          icon: Clock3 },
    { key: 'heavy',     label: 'Heavy',          icon: Weight },
  ];

  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="p-6 max-w-7xl mx-auto pt-24">

        {/* ── Page Header ── */}
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-white tracking-tight">Shopping Carts</h1>
          <p className="text-neutral-500 mt-1 text-sm">
            Abandoned carts, payment failures, and heavy sessions
          </p>
        </div>

        {/* ── Stats Cards ── */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-8">
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <ShoppingCart className="w-4 h-4 text-white" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Total Carts</span>
              </div>
              <p className="text-2xl font-semibold text-white">{stats.total}</p>
              <div className="flex gap-3 mt-2 text-xs text-neutral-500">
                <span>{stats.guest} guest</span>
                <span>{stats.registered} registered</span>
              </div>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Ban className="w-4 h-4 text-red-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Abandoned</span>
              </div>
              <p className="text-2xl font-semibold text-red-400">{stats.abandoned}</p>
              <p className="text-xs text-neutral-500 mt-1">Inactive &gt;72 hours</p>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Weight className="w-4 h-4 text-purple-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Heavy</span>
              </div>
              <p className="text-2xl font-semibold text-purple-400">{stats.heavy}</p>
              <p className="text-xs text-neutral-500 mt-1">10+ items in cart</p>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Unpaid Orders</span>
              </div>
              <p className="text-2xl font-semibold text-amber-400">{stats.unpaidOrders}</p>
              <p className="text-xs text-neutral-500 mt-1">{Number(stats.unpaidOrdersValue || 0).toLocaleString()} total value</p>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <CreditCard className="w-4 h-4 text-red-400" />
                <span className="text-xs text-neutral-500 uppercase tracking-wider">Failed / Refunded</span>
              </div>
              <p className="text-2xl font-semibold text-red-400">{stats.failedPayments}</p>
              <p className="text-xs text-neutral-500 mt-1">Payment issues</p>
            </div>
          </div>
        )}

        {/* ── Tabs ── */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto">
          {tabs.map(t => (
            <button key={t.key} onClick={() => { setActiveTab(t.key); setPage(1); }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all border whitespace-nowrap ${
                activeTab === t.key
                  ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-400'
                  : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
              }`}>
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Filters ── */}
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by email, name, guest ID..."
              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50" />
          </div>
          <div className="flex gap-2">
            {['all', 'guest', 'registered'].map(t => (
              <button key={t} onClick={() => { setTypeFilter(t); setPage(1); }}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium border transition-all ${
                  typeFilter === t
                    ? 'bg-indigo-500/20 border-indigo-500/30 text-indigo-400'
                    : 'bg-white/5 border-white/10 text-neutral-500 hover:text-white'
                }`}>
                {t === 'all' ? 'All Types' : t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* ── Carts Table ── */}
        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner /></div>
        ) : error ? (
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
            <p className="text-red-400">{error}</p>
          </div>
        ) : carts.length === 0 ? (
          <div className="text-center py-20">
            <ShoppingCart className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
            <p className="text-neutral-500">No carts found.</p>
          </div>
        ) : (
          <>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Customer</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Type</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Health</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Items</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Qty</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Last Activity</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Idle</th>
                    <th className="text-right px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider"></th>
                  </tr>
                </thead>
                <tbody>
                  {carts.map(c => {
                    const h = HEALTH_CONFIG[c.health] || HEALTH_CONFIG.active;
                    return (
                      <tr key={c.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="px-4 py-3">
                          {c.customerName ? (
                            <div>
                              <p className="text-white font-medium">{c.customerName}</p>
                              <p className="text-xs text-neutral-500">{c.userEmail}</p>
                            </div>
                          ) : (
                            <div>
                              <p className="text-neutral-400">Guest</p>
                              <p className="text-xs text-neutral-600 font-mono">{c.guestId?.slice(0, 16)}...</p>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${
                            c.isGuest
                              ? 'text-orange-400 bg-orange-400/10 border-orange-400/20'
                              : 'text-blue-400 bg-blue-400/10 border-blue-400/20'
                          }`}>
                            {c.isGuest ? 'Guest' : 'Registered'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${h.color}`}>
                            {h.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-neutral-400">
                          <div className="flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5" />
                            <span>{c.itemCount}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={c.totalQuantity >= 10 ? 'text-purple-400 font-medium' : 'text-neutral-400'}>
                            {c.totalQuantity}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-neutral-400 text-xs">
                          {c.lastActivity ? new Date(c.lastActivity).toLocaleString() : '—'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {c.hoursSinceActivity !== null ? (
                            <span className={
                              c.hoursSinceActivity > 72 ? 'text-red-400' :
                              c.hoursSinceActivity > 24 ? 'text-amber-400' :
                              'text-neutral-400'
                            }>
                              {c.hoursSinceActivity}h
                            </span>
                          ) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => fetchCartDetail(c.id)}
                              className="p-1.5 text-neutral-500 hover:text-white transition-colors rounded-lg hover:bg-white/5">
                              <Eye className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteCart(c.id)}
                              className="p-1.5 text-neutral-600 hover:text-red-400 transition-colors rounded-lg hover:bg-white/5">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <p className="text-xs text-neutral-500">Showing {(page - 1) * LIMIT + 1}-{Math.min(page * LIMIT, total)} of {total}</p>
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

        {/* ── Payment Issues ── */}
        {paymentIssues.length > 0 && activeTab === 'all' && (
          <div className="mt-10">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              Payment Issues
            </h2>
            <div className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Order</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Customer</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Status</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Payment</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Total</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Unpaid</th>
                    <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {paymentIssues.map(o => {
                    const ps = PAYMENT_STATUS_CONFIG[o.paymentStatus] || PAYMENT_STATUS_CONFIG.unpaid;
                    return (
                      <tr key={o.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <span className="text-white font-mono text-xs">{o.orderNumber}</span>
                        </td>
                        <td className="px-4 py-3 text-neutral-400 text-sm">
                          {o.customerName || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs text-neutral-400">{o.status}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${ps.color}`}>
                            {ps.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-white text-sm">
                          {Number(o.totalAmount || 0).toLocaleString()} {o.currency}
                        </td>
                        <td className="px-4 py-3">
                          {o.unpaidAmount > 0 ? (
                            <span className="text-red-400 text-sm font-medium">
                              {Number(o.unpaidAmount).toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-neutral-500 text-sm">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-neutral-400 text-xs">
                          {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── Cart Detail Modal ── */}
        {selectedCart && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedCart(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between p-6 border-b border-white/10">
                <h2 className="text-lg font-semibold text-white">Cart Details</h2>
                <button onClick={() => setSelectedCart(null)} className="text-neutral-500 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
              {detailLoading ? (
                <div className="flex justify-center py-12"><LoadingSpinner /></div>
              ) : (
                <div className="p-6 space-y-6">
                  {/* Customer info */}
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-lg font-semibold text-white">
                      {selectedCart.customerName ? selectedCart.customerName[0] : <ShoppingCart className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="text-white font-medium">
                        {selectedCart.customerName || 'Guest Cart'}
                      </p>
                      {selectedCart.userEmail && <p className="text-xs text-neutral-500">{selectedCart.userEmail}</p>}
                      {selectedCart.userPhone && <p className="text-xs text-neutral-500">{selectedCart.userPhone}</p>}
                      {selectedCart.isGuest && (
                        <p className="text-xs text-neutral-600 font-mono">Guest ID: {selectedCart.guestId}</p>
                      )}
                    </div>
                  </div>

                  {/* Cart stats */}
                  <div className="grid grid-cols-4 gap-3">
                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl text-center">
                      <p className="text-xl font-semibold text-white">{selectedCart.itemCount}</p>
                      <p className="text-xs text-neutral-500">Unique Items</p>
                    </div>
                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl text-center">
                      <p className="text-xl font-semibold text-white">{selectedCart.totalQuantity}</p>
                      <p className="text-xs text-neutral-500">Total Qty</p>
                    </div>
                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl text-center">
                      <p className={`text-xl font-semibold ${
                        selectedCart.hoursSinceActivity > 72 ? 'text-red-400' :
                        selectedCart.hoursSinceActivity > 24 ? 'text-amber-400' :
                        'text-emerald-400'
                      }`}>
                        {selectedCart.hoursSinceActivity}h
                      </p>
                      <p className="text-xs text-neutral-500">Idle Time</p>
                    </div>
                    <div className="p-3 bg-white/[0.03] border border-white/10 rounded-xl text-center">
                      <p className="text-xl font-semibold text-indigo-400">
                        {selectedCart.estimatedTotal ? selectedCart.estimatedTotal.toLocaleString() : '—'}
                      </p>
                      <p className="text-xs text-neutral-500">Est. Total ({selectedCart.estimatedCurrency || 'IRR'})</p>
                    </div>
                  </div>

                  {/* Cart items with product info */}
                  {Array.isArray(selectedCart.items) && selectedCart.items.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-white mb-3">Cart Items</h3>
                      <div className="space-y-2">
                        {selectedCart.items.map((item, i) => {
                          const p = item.product;
                          return (
                            <div key={i} className="flex items-center gap-4 p-3 bg-white/[0.03] border border-white/10 rounded-xl">
                              {/* Product image */}
                              <div className="w-14 h-14 rounded-lg bg-white/5 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                                {p?.thumbnail ? (
                                  <img src={p.thumbnail} alt={p.productName || ''} className="w-full h-full object-cover" />
                                ) : (
                                  <Package className="w-5 h-5 text-neutral-600" />
                                )}
                              </div>

                              {/* Product info */}
                              <div className="flex-1 min-w-0">
                                {p?.productName ? (
                                  <>
                                    <p className="text-sm text-white font-medium truncate">{p.productName}</p>
                                    <p className="text-xs text-neutral-500 truncate">{p.variantName}</p>
                                  </>
                                ) : (
                                  <p className="text-sm text-neutral-400 font-mono truncate">Variant #{item.variantId}</p>
                                )}
                                <div className="flex items-center gap-3 mt-1">
                                  {p?.category && <span className="text-xs text-neutral-600">{p.category}</span>}
                                  {item.addedAt && (
                                    <span className="text-xs text-neutral-600">
                                      Added: {new Date(item.addedAt).toLocaleDateString()}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Price + Quantity */}
                              <div className="text-right shrink-0">
                                {p?.price ? (
                                  <p className="text-sm text-white font-medium">
                                    {Number(p.price).toLocaleString()} <span className="text-xs text-neutral-500">{p.currency}</span>
                                  </p>
                                ) : (
                                  <p className="text-sm text-neutral-600">—</p>
                                )}
                                <div className="flex items-center justify-end gap-2 mt-1">
                                  <span className="text-xs text-neutral-400">x{item.quantity}</span>
                                  {p?.price && (
                                    <span className="text-xs text-indigo-400 font-medium">
                                      {(Number(p.price) * item.quantity).toLocaleString()}
                                    </span>
                                  )}
                                </div>
                                {p?.stock !== undefined && (
                                  <p className={`text-xs mt-0.5 ${p.stock > 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                                    {p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Related orders */}
                  {selectedCart.relatedOrders?.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-white mb-3">Recent Orders</h3>
                      <div className="space-y-2">
                        {selectedCart.relatedOrders.map(o => {
                          const ps = PAYMENT_STATUS_CONFIG[o.paymentStatus] || PAYMENT_STATUS_CONFIG.unpaid;
                          return (
                            <div key={o.id} className="flex items-center justify-between p-3 bg-white/[0.03] border border-white/10 rounded-xl">
                              <div>
                                <p className="text-sm text-white font-mono">{o.orderNumber}</p>
                                <p className="text-xs text-neutral-500">{new Date(o.createdAt).toLocaleDateString()}</p>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-sm text-neutral-400">{Number(o.totalAmount || 0).toLocaleString()}</span>
                                <span className={`px-2 py-0.5 rounded text-xs font-medium border ${ps.color}`}>{ps.label}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Meta info */}
                  <div className="flex flex-wrap gap-4 text-xs text-neutral-500 pt-2 border-t border-white/5">
                    <span>Created: {selectedCart.createdAt ? new Date(selectedCart.createdAt).toLocaleString() : '—'}</span>
                    <span>Last activity: {selectedCart.lastActivity ? new Date(selectedCart.lastActivity).toLocaleString() : '—'}</span>
                    {selectedCart.userRole && <span>Role: {selectedCart.userRole}</span>}
                    {selectedCart.userIsActive !== undefined && (
                      <span>{selectedCart.userIsActive ? 'Active user' : 'Inactive user'}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Carts;
