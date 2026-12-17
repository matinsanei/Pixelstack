import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAccessToken } from 'services/authStore';
const DOMAIN = import.meta.env.VITE_DOMAIN_NAME || '';
import {
  Search, ShoppingCart, Banknote, TrendingUp, TrendingDown,
  Package, CreditCard, Clock, CheckCircle, XCircle, AlertTriangle,
  ChevronLeft, ChevronRight, Eye, X, ExternalLink, RefreshCw,
  Filter, ArrowUpDown, Truck, RotateCcw,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const STATUS_META = {
  pending: { color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20' },
  confirmed: { color: 'text-blue-400', bg: 'bg-blue-400/10 border-blue-400/20' },
  processing: { color: 'text-indigo-400', bg: 'bg-indigo-400/10 border-indigo-400/20' },
  shipped: { color: 'text-purple-400', bg: 'bg-purple-400/10 border-purple-400/20' },
  delivered: { color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
  cancelled: { color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
  refunded: { color: 'text-orange-400', bg: 'bg-orange-400/10 border-orange-400/20' },
};

const PAYMENT_STATUS_META = {
  unpaid: { color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
  paid: { color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
  partially_paid: { color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20' },
  refunded: { color: 'text-orange-400', bg: 'bg-orange-400/10 border-orange-400/20' },
};

const TX_STATUS_META = {
  pending: { color: 'text-amber-400' },
  processing: { color: 'text-blue-400' },
  success: { color: 'text-emerald-400' },
  failed: { color: 'text-red-400' },
  refunded: { color: 'text-orange-400' },
};

const statusLabel = (t, s) => {
  const cap = s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : 'Pending';
  return t(`orders:status${cap}`);
};
const paymentLabel = (t, s) => {
  if (s === 'partially_paid') return t('orders:paymentPartial');
  const cap = s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : 'Unpaid';
  return t(`orders:payment${cap}`);
};
const txLabel = (t, s) => {
  const cap = s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : 'Pending';
  return t(`orders:tx${cap}`);
};

// Amounts are Iranian Rials — always show the exact value with thousands
// separators. No K/M/B abbreviations: admins must see precise amounts.
const formatCurrency = (amount) => {
  const n = Number(amount) || 0;
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
};

const OrdersManagement = () => {
  const { t, i18n } = useTranslation();
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const detailReqRef = useRef(0);
  // Refresh calls fetchOrders directly, so a response from a page the user
  // has already left must not clamp or replace the current page.
  const listReqRef = useRef(0);
  const listAbortRef = useRef(null);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const LIMIT = 20;

  const fetchOrders = useCallback(async (signal) => {
    const reqId = ++listReqRef.current;
    listAbortRef.current?.abort();
    const ownController = signal ? null : new AbortController();
    if (ownController) listAbortRef.current = ownController;
    const effectiveSignal = signal || ownController.signal;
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
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (paymentFilter) params.set('paymentStatus', paymentFilter);

      const res = await fetch(`${API_URL}/api/admin/orders?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        signal: effectiveSignal,
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (reqId !== listReqRef.current) return;
      if (res.ok && data.success) {
        const nextTotal = Number(data.meta?.total) || 0;
        const maxPage = Math.max(1, Math.ceil(nextTotal / LIMIT));
        if (data.data.length === 0 && page > maxPage) {
          // The last row on this page disappeared; go back to a valid page
          // instead of hiding pagination behind an empty state.
          setPage(maxPage);
          return;
        }
        setOrders(data.data);
        setTotal(nextTotal);
      } else {
        setError(data.error || data.message || t('orders:errorLoad'));
      }
    } catch (err) {
      if (reqId === listReqRef.current && err?.name !== 'AbortError') setError(t('orders:errorLoad'));
    } finally {
      if (reqId === listReqRef.current && !effectiveSignal?.aborted) setLoading(false);
    }
  }, [page, search, statusFilter, paymentFilter, sortBy, sortOrder, t]);

  const fetchStats = useCallback(async () => {
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/orders/stats`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setStats(data.data);
    } catch { /* ignore */ }
  }, []);

  const fetchOrderDetail = async (id) => {
    const reqId = ++detailReqRef.current;
    setDetailLoading(true);
    setDetailError(null);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/orders/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      if (reqId !== detailReqRef.current) return;
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      if (reqId !== detailReqRef.current) return;
      if (res.ok && data.success) {
        setSelectedOrder(data.data);
      } else {
        setDetailError(data.error || data.message || t('orders:errorLoad'));
      }
    } catch {
      if (reqId === detailReqRef.current) setDetailError(t('orders:errorLoad'));
    }
    finally { if (reqId === detailReqRef.current) setDetailLoading(false); }
  };

  useEffect(() => {
    // Invalidate and abort any in-flight manual Refresh immediately when query
    // parameters change so it cannot resolve or clamp during the search debounce.
    ++listReqRef.current;
    listAbortRef.current?.abort();
    const controller = new AbortController();
    const timer = setTimeout(() => fetchOrders(controller.signal), search ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchOrders, search]);
  useEffect(() => { fetchStats(); }, [fetchStats]);

  const totalPages = Math.ceil(total / LIMIT);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortOrder(o => o === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
  };

  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="p-6 max-w-[1400px] mx-auto pt-24">
        {/* Page Header */}
        <div className="flex items-center justify-between flex-wrap gap-3 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <ShoppingCart className="w-7 h-7 text-indigo-400" />
              <h1 className="text-3xl font-semibold text-white tracking-tight">{t('orders:title')}</h1>
            </div>
            <p className="text-neutral-500 mt-1 text-sm ml-10">{t('orders:subtitle')}</p>
          </div>
          <button
            onClick={() => { fetchOrders(); fetchStats(); }}
            className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            {t('orders:refresh')}
          </button>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            {[
              { label: t('orders:statTotalOrders'), value: stats.totalOrders, icon: Package, color: 'text-white' },
              { label: t('orders:statRevenue'), value: formatCurrency(stats.totalRevenue), icon: Banknote, color: 'text-emerald-400' },
              { label: t('orders:statPaid'), value: formatCurrency(stats.totalPaid), icon: CreditCard, color: 'text-blue-400' },
              { label: t('orders:statAvgOrder'), value: formatCurrency(stats.avgOrderValue), icon: TrendingUp, color: 'text-purple-400' },
              { label: t('orders:statDelivered'), value: stats.delivered, icon: CheckCircle, color: 'text-emerald-400' },
              { label: t('orders:statUnpaid'), value: stats.unpaid, icon: AlertTriangle, color: 'text-amber-400' },
            ].map(s => (
              <div key={s.label} className="bg-white/[0.03] border border-white/10 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <s.icon className={`w-4 h-4 ${s.color}`} />
                  <span className="text-xs text-neutral-500 uppercase tracking-wider">{s.label}</span>
                </div>
                <p className={`text-xl font-semibold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder={t('orders:searchPlaceholder')}
              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="w-full sm:w-auto px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none"
          >
            <option value="">{t('orders:allStatus')}</option>
            {Object.entries(STATUS_META).map(([k]) => (
              <option key={k} value={k}>{statusLabel(t, k)}</option>
            ))}
          </select>
          <select
            value={paymentFilter}
            onChange={e => { setPaymentFilter(e.target.value); setPage(1); }}
            className="w-full sm:w-auto px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none"
          >
            <option value="">{t('orders:allPayments')}</option>
            {Object.entries(PAYMENT_STATUS_META).map(([k]) => (
              <option key={k} value={k}>{paymentLabel(t, k)}</option>
            ))}
          </select>
        </div>

        {/* Detail Error Banner */}
        {detailError && (
          <div className="mb-4 p-4 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center justify-between gap-4">
            <p className="text-sm text-red-400">{detailError}</p>
            <button
              type="button"
              onClick={() => setDetailError(null)}
              aria-label={t('orders:dismissError')}
              className="text-xs text-red-300 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* Orders Table */}
        {loading ? (
          <div className="flex justify-center py-20"><LoadingSpinner /></div>
        ) : error ? (
          <div className="p-6 bg-red-500/10 border border-red-500/20 rounded-xl text-center">
            <p className="text-red-400">{error}</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="text-center py-20">
            <ShoppingCart className="w-12 h-12 text-neutral-700 mx-auto mb-4" />
            <p className="text-neutral-500">{t('orders:empty')}</p>
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('order_number')}>
                        <span className="flex items-center gap-1">{t('orders:colOrder')} <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('orders:colCustomer')}</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('orders:colItems')}</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('total_amount')}>
                        <span className="flex items-center gap-1">{t('orders:colTotal')} <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('orders:colStatus')}</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">{t('orders:colPayment')}</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('created_at')}>
                        <span className="flex items-center gap-1">{t('orders:colDate')} <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-right px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map(o => {
                      const sc = STATUS_META[o.status] || STATUS_META.pending;
                      const pc = PAYMENT_STATUS_META[o.paymentStatus] || PAYMENT_STATUS_META.unpaid;
                      return (
                        <tr key={o.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                          <td className="px-4 py-3">
                            <span className="text-white font-mono text-xs">{o.orderNumber}</span>
                          </td>
                          <td className="px-4 py-3">
                            {o.user ? (
                              <div>
                                <p className="text-white text-sm">{o.user.firstName} {o.user.lastName}</p>
                                <p className="text-xs text-neutral-500">{o.user.email}</p>
                              </div>
                            ) : (
                              <span className="text-neutral-600 text-xs">{t('orders:guest')}</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-neutral-400 text-xs">{o.itemCount} {t(o.itemCount === 1 ? 'orders:item' : 'orders:items')}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-white font-medium">{formatCurrency(o.totalAmount)} <span className="text-neutral-500 text-xs">{o.currency}</span></span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${sc.bg} ${sc.color}`}>
                              {statusLabel(t, o.status)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${pc.bg} ${pc.color}`}>
                              {paymentLabel(t, o.paymentStatus)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-neutral-400 text-xs">
                            {o.createdAt ? new Date(o.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {o.saleorOrderId && (
                              <a
                                  href={`https://dashboard.${DOMAIN}/dashboard/orders/${o.saleorOrderId}/`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 text-neutral-500 hover:text-indigo-400 transition-colors rounded-lg hover:bg-white/5"
                                  title={t('orders:openSaleorTitle')}
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              )}
                              <button
                                onClick={() => fetchOrderDetail(o.id)}
                                className="p-1.5 text-neutral-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile: order cards */}
            <div className="md:hidden space-y-3">
              {orders.map(o => {
                const sc = STATUS_META[o.status] || STATUS_META.pending;
                const pc = PAYMENT_STATUS_META[o.paymentStatus] || PAYMENT_STATUS_META.unpaid;
                return (
                  <button key={o.id} onClick={() => fetchOrderDetail(o.id)}
                    className="w-full text-left bg-white/[0.03] border border-white/10 rounded-xl p-4 hover:bg-white/[0.05] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-white font-mono text-sm truncate">{o.orderNumber}</p>
                        <p className="text-xs text-neutral-500 truncate mt-0.5">
                          {o.user ? `${o.user.firstName} ${o.user.lastName}` : t('orders:guest')} · {o.itemCount} {t(o.itemCount === 1 ? 'orders:item' : 'orders:items')}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-600 flex-shrink-0 mt-1" />
                    </div>
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${sc.bg} ${sc.color}`}>{statusLabel(t, o.status)}</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${pc.bg} ${pc.color}`}>{paymentLabel(t, o.paymentStatus)}</span>
                      <span className="ml-auto text-xs text-neutral-500">{o.createdAt ? new Date(o.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US') : '—'}</span>
                    </div>
                    <p className="text-sm text-white font-medium mt-3">
                      {formatCurrency(o.totalAmount)} <span className="text-neutral-500 text-xs">{o.currency}</span>
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between flex-wrap gap-3 mt-4">
                <p className="text-xs text-neutral-500">
                  {t('orders:showingRange', { start: (page - 1) * LIMIT + 1, end: Math.min(page * LIMIT, total), total })}
                </p>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-2 bg-white/5 border border-white/10 rounded-lg text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-neutral-500">{t('orders:pageInfo', { page, totalPages })}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-2 bg-white/5 border border-white/10 rounded-lg text-neutral-400 hover:text-white disabled:opacity-30">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Order Detail Modal */}
        {selectedOrder && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between flex-wrap gap-3 p-6 border-b border-white/10 sticky top-0 bg-neutral-900 z-10">
                <div>
                  <h2 className="text-lg font-semibold text-white">{t('orders:detailTitle', { number: selectedOrder.orderNumber })}</h2>
                  <p className="text-xs text-neutral-500 mt-1">{t('orders:detailId', { id: selectedOrder.id })}</p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedOrder.saleorOrderId && (
                    <a
                      href={`https://dashboard.${DOMAIN}/dashboard/orders/${selectedOrder.saleorOrderId}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/20 text-indigo-300 rounded-lg text-xs font-medium hover:bg-indigo-500/30 transition-colors border border-indigo-500/30"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {t('orders:openSaleor')}
                    </a>
                  )}
                  <button onClick={() => setSelectedOrder(null)} className="text-neutral-500 hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {detailLoading ? (
                <div className="flex justify-center py-12"><LoadingSpinner /></div>
              ) : (
                <div className="p-6 space-y-6">
                  {/* Order Info Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">{t('orders:statStatus')}</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${(STATUS_META[selectedOrder.status] || STATUS_META.pending).bg} ${(STATUS_META[selectedOrder.status] || STATUS_META.pending).color}`}>
                        {statusLabel(t, selectedOrder.status)}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">{t('orders:statPayment')}</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${(PAYMENT_STATUS_META[selectedOrder.paymentStatus] || PAYMENT_STATUS_META.unpaid).bg} ${(PAYMENT_STATUS_META[selectedOrder.paymentStatus] || PAYMENT_STATUS_META.unpaid).color}`}>
                        {paymentLabel(t, selectedOrder.paymentStatus)}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">{t('orders:statTotal')}</p>
                      <p className="text-white font-medium">{formatCurrency(selectedOrder.totalAmount)} {selectedOrder.currency}</p>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">{t('orders:statPaidAmount')}</p>
                      <p className="text-emerald-400 font-medium">{formatCurrency(selectedOrder.paidAmount)} {selectedOrder.currency}</p>
                    </div>
                  </div>

                  {/* Customer */}
                  {selectedOrder.user && (
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                      <h3 className="text-sm font-medium text-white mb-2">{t('orders:customerTitle')}</h3>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-sm font-medium text-white">
                          {selectedOrder.user.firstName?.[0]}{selectedOrder.user.lastName?.[0]}
                        </div>
                        <div>
                          <p className="text-white text-sm">{selectedOrder.user.firstName} {selectedOrder.user.lastName}</p>
                          <p className="text-xs text-neutral-500">{selectedOrder.user.email}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Items */}
                  {selectedOrder.items?.length > 0 && (
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                      <h3 className="text-sm font-medium text-white mb-3">{t('orders:itemsTitle', { count: selectedOrder.items.length })}</h3>
                      <div className="space-y-2">
                        {selectedOrder.items.map((item) => (
                          <div key={item.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                            <div className="flex-1">
                              <p className="text-sm text-white">{item.productName || t('orders:unknownProduct')}</p>
                              {item.variantName && <p className="text-xs text-neutral-500">{item.variantName}</p>}
                              {item.sku && <p className="text-xs text-neutral-600 font-mono">{t('orders:sku')}: {item.sku}</p>}
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-white">x{item.quantity}</p>
                              <p className="text-xs text-neutral-400">{formatCurrency(item.totalPrice)} {selectedOrder.currency}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Payments */}
                  {selectedOrder.payments?.length > 0 && (
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                      <h3 className="text-sm font-medium text-white mb-3">{t('orders:paymentsTitle')}</h3>
                      <div className="space-y-2">
                        {selectedOrder.payments.map((p) => {
                          const txStatus = TX_STATUS_META[p.status] || TX_STATUS_META.pending;
                          return (
                            <div key={p.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                              <div>
                                <p className="text-sm text-white">{p.gatewayName || p.gatewaySlug || t('orders:unknownGateway')}</p>
                                {p.gatewayTxId && <p className="text-xs text-neutral-600 font-mono">{t('orders:tx')}: {p.gatewayTxId}</p>}
                                {p.paidAt && <p className="text-xs text-neutral-500">{t('orders:paidAt')}: {new Date(p.paidAt).toLocaleString(i18n.language === 'fa' ? 'fa-IR' : 'en-US')}</p>}
                                {p.errorMessage && <p className="text-xs text-red-400">{p.errorMessage}</p>}
                              </div>
                              <div className="text-right">
                                <p className="text-sm text-white font-medium">{formatCurrency(p.amount)} {p.currency}</p>
                                <span className={`text-xs ${txStatus.color}`}>{txLabel(t, p.status)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Status History */}
                  {selectedOrder.statusHistory?.length > 0 && (
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                      <h3 className="text-sm font-medium text-white mb-3">{t('orders:statusHistory')}</h3>
                      <div className="space-y-3">
                        {selectedOrder.statusHistory.map((h, i) => (
                          <div key={h.id} className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <div className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5" />
                              {i < selectedOrder.statusHistory.length - 1 && <div className="w-px flex-1 bg-white/10 mt-1" />}
                            </div>
                            <div>
                              <p className="text-sm text-white">{h.status}</p>
                              {h.comment && <p className="text-xs text-neutral-500 mt-0.5">{h.comment}</p>}
                              <p className="text-xs text-neutral-600 mt-0.5">
                                {h.changedBy} · {h.createdAt ? new Date(h.createdAt).toLocaleString() : ''}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Shipping Address */}
                  {selectedOrder.shippingAddress && (
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                      <h3 className="text-sm font-medium text-white mb-2">{t('orders:shippingAddress')}</h3>
                      <div className="text-sm text-neutral-400 space-y-1">
                        <p>{selectedOrder.shippingAddress.fullName}</p>
                        <p>{selectedOrder.shippingAddress.addressLine1}</p>
                        {selectedOrder.shippingAddress.addressLine2 && <p>{selectedOrder.shippingAddress.addressLine2}</p>}
                        <p>{selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.province}</p>
                        <p>{selectedOrder.shippingAddress.country} — {selectedOrder.shippingAddress.postalCode}</p>
                        {selectedOrder.shippingAddress.phone && <p>{t('orders:tel')}: {selectedOrder.shippingAddress.phone}</p>}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrdersManagement;
