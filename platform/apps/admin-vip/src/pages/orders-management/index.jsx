import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getAccessToken } from 'services/authStore';
const DOMAIN = import.meta.env.VITE_DOMAIN_NAME || '';
import {
  Search, ShoppingCart, DollarSign, TrendingUp, TrendingDown,
  Package, CreditCard, Clock, CheckCircle, XCircle, AlertTriangle,
  ChevronLeft, ChevronRight, Eye, X, ExternalLink, RefreshCw,
  Filter, ArrowUpDown, Truck, RotateCcw,
} from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20' },
  confirmed: { label: 'Confirmed', color: 'text-blue-400', bg: 'bg-blue-400/10 border-blue-400/20' },
  processing: { label: 'Processing', color: 'text-indigo-400', bg: 'bg-indigo-400/10 border-indigo-400/20' },
  shipped: { label: 'Shipped', color: 'text-purple-400', bg: 'bg-purple-400/10 border-purple-400/20' },
  delivered: { label: 'Delivered', color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
  cancelled: { label: 'Cancelled', color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
  refunded: { label: 'Refunded', color: 'text-orange-400', bg: 'bg-orange-400/10 border-orange-400/20' },
};

const PAYMENT_STATUS_CONFIG = {
  unpaid: { label: 'Unpaid', color: 'text-red-400', bg: 'bg-red-400/10 border-red-400/20' },
  paid: { label: 'Paid', color: 'text-emerald-400', bg: 'bg-emerald-400/10 border-emerald-400/20' },
  partially_paid: { label: 'Partial', color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/20' },
  refunded: { label: 'Refunded', color: 'text-orange-400', bg: 'bg-orange-400/10 border-orange-400/20' },
};

const TX_STATUS_CONFIG = {
  pending: { label: 'Pending', color: 'text-amber-400' },
  processing: { label: 'Processing', color: 'text-blue-400' },
  success: { label: 'Success', color: 'text-emerald-400' },
  failed: { label: 'Failed', color: 'text-red-400' },
  refunded: { label: 'Refunded', color: 'text-orange-400' },
};

const formatCurrency = (amount) => {
  if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toFixed(1)}B`;
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000) return `${(amount / 1_000).toFixed(1)}K`;
  return amount.toLocaleString();
};

const OrdersManagement = () => {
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
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('desc');
  const LIMIT = 20;

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = getAccessToken();
      const params = new URLSearchParams({
        limit: String(LIMIT),
        offset: String((page - 1) * LIMIT),
        sortBy,
        sortOrder,
      });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (paymentFilter) params.set('paymentStatus', paymentFilter);

      const res = await fetch(`${API_URL}/api/admin/orders?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) {
        setOrders(data.data);
        setTotal(data.meta.total);
      }
    } catch {
      setError('Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, paymentFilter, sortBy, sortOrder]);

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
    setDetailLoading(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`${API_URL}/api/admin/orders/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = await res.json();
      if (data.success) setSelectedOrder(data.data);
    } catch { /* ignore */ }
    finally { setDetailLoading(false); }
  };

  useEffect(() => { fetchOrders(); }, [fetchOrders]);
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
              <h1 className="text-3xl font-semibold text-white tracking-tight">Orders & Transactions</h1>
            </div>
            <p className="text-neutral-500 mt-1 text-sm ml-10">All purchases and sales recorded in PostgreSQL — independent of Saleor</p>
          </div>
          <button
            onClick={() => { fetchOrders(); fetchStats(); }}
            className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
            {[
              { label: 'Total Orders', value: stats.totalOrders, icon: Package, color: 'text-white' },
              { label: 'Revenue', value: `IRR ${formatCurrency(stats.totalRevenue)}`, icon: DollarSign, color: 'text-emerald-400' },
              { label: 'Paid', value: `IRR ${formatCurrency(stats.totalPaid)}`, icon: CreditCard, color: 'text-blue-400' },
              { label: 'Avg Order', value: `IRR ${formatCurrency(stats.avgOrderValue)}`, icon: TrendingUp, color: 'text-purple-400' },
              { label: 'Delivered', value: stats.delivered, icon: CheckCircle, color: 'text-emerald-400' },
              { label: 'Unpaid', value: stats.unpaid, icon: AlertTriangle, color: 'text-amber-400' },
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
              placeholder="Search by order number, email, name..."
              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="w-full sm:w-auto px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none"
          >
            <option value="">All Status</option>
            {Object.entries(STATUS_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <select
            value={paymentFilter}
            onChange={e => { setPaymentFilter(e.target.value); setPage(1); }}
            className="w-full sm:w-auto px-3 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white focus:outline-none"
          >
            <option value="">All Payments</option>
            {Object.entries(PAYMENT_STATUS_CONFIG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
        </div>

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
            <p className="text-neutral-500">No orders found.</p>
          </div>
        ) : (
          <>
            <div className="hidden md:block bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('order_number')}>
                        <span className="flex items-center gap-1">Order <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Customer</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Items</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('total_amount')}>
                        <span className="flex items-center gap-1">Total <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Status</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider">Payment</th>
                      <th className="text-left px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider cursor-pointer hover:text-white" onClick={() => toggleSort('created_at')}>
                        <span className="flex items-center gap-1">Date <ArrowUpDown className="w-3 h-3" /></span>
                      </th>
                      <th className="text-right px-4 py-3 text-xs text-neutral-500 uppercase tracking-wider"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map(o => {
                      const sc = STATUS_CONFIG[o.status] || STATUS_CONFIG.pending;
                      const pc = PAYMENT_STATUS_CONFIG[o.paymentStatus] || PAYMENT_STATUS_CONFIG.unpaid;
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
                              <span className="text-neutral-600 text-xs">Guest</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-neutral-400 text-xs">{o.itemCount} item{o.itemCount !== 1 ? 's' : ''}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-white font-medium">{formatCurrency(o.totalAmount)} <span className="text-neutral-500 text-xs">{o.currency}</span></span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${sc.bg} ${sc.color}`}>
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${pc.bg} ${pc.color}`}>
                              {pc.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-neutral-400 text-xs">
                            {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1">
                              {o.saleorOrderId && (
                              <a
                                  href={`https://dashboard.${DOMAIN}/dashboard/orders/${o.saleorOrderId}/`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 text-neutral-500 hover:text-indigo-400 transition-colors rounded-lg hover:bg-white/5"
                                  title="Open in Saleor Dashboard"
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
                const sc = STATUS_CONFIG[o.status] || STATUS_CONFIG.pending;
                const pc = PAYMENT_STATUS_CONFIG[o.paymentStatus] || PAYMENT_STATUS_CONFIG.unpaid;
                return (
                  <button key={o.id} onClick={() => fetchOrderDetail(o.id)}
                    className="w-full text-left bg-white/[0.03] border border-white/10 rounded-xl p-4 hover:bg-white/[0.05] transition-colors">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-white font-mono text-sm truncate">{o.orderNumber}</p>
                        <p className="text-xs text-neutral-500 truncate mt-0.5">
                          {o.user ? `${o.user.firstName} ${o.user.lastName}` : 'Guest'} · {o.itemCount} item{o.itemCount !== 1 ? 's' : ''}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-neutral-600 flex-shrink-0 mt-1" />
                    </div>
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${sc.bg} ${sc.color}`}>{sc.label}</span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${pc.bg} ${pc.color}`}>{pc.label}</span>
                      <span className="ml-auto text-xs text-neutral-500">{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : '—'}</span>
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

        {/* Order Detail Modal */}
        {selectedOrder && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelectedOrder(null)}>
            <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between flex-wrap gap-3 p-6 border-b border-white/10 sticky top-0 bg-neutral-900 z-10">
                <div>
                  <h2 className="text-lg font-semibold text-white">Order {selectedOrder.orderNumber}</h2>
                  <p className="text-xs text-neutral-500 mt-1">ID: {selectedOrder.id}</p>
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
                      Open in Saleor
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
                      <p className="text-xs text-neutral-500 mb-1">Status</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${(STATUS_CONFIG[selectedOrder.status] || STATUS_CONFIG.pending).bg} ${(STATUS_CONFIG[selectedOrder.status] || STATUS_CONFIG.pending).color}`}>
                        {selectedOrder.status}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">Payment</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium border ${(PAYMENT_STATUS_CONFIG[selectedOrder.paymentStatus] || PAYMENT_STATUS_CONFIG.unpaid).bg} ${(PAYMENT_STATUS_CONFIG[selectedOrder.paymentStatus] || PAYMENT_STATUS_CONFIG.unpaid).color}`}>
                        {selectedOrder.paymentStatus}
                      </span>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">Total</p>
                      <p className="text-white font-medium">{formatCurrency(selectedOrder.totalAmount)} {selectedOrder.currency}</p>
                    </div>
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-3">
                      <p className="text-xs text-neutral-500 mb-1">Paid</p>
                      <p className="text-emerald-400 font-medium">{formatCurrency(selectedOrder.paidAmount)} {selectedOrder.currency}</p>
                    </div>
                  </div>

                  {/* Customer */}
                  {selectedOrder.user && (
                    <div className="bg-white/[0.03] border border-white/5 rounded-xl p-4">
                      <h3 className="text-sm font-medium text-white mb-2">Customer</h3>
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
                      <h3 className="text-sm font-medium text-white mb-3">Items ({selectedOrder.items.length})</h3>
                      <div className="space-y-2">
                        {selectedOrder.items.map((item) => (
                          <div key={item.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                            <div className="flex-1">
                              <p className="text-sm text-white">{item.productName || 'Unknown Product'}</p>
                              {item.variantName && <p className="text-xs text-neutral-500">{item.variantName}</p>}
                              {item.sku && <p className="text-xs text-neutral-600 font-mono">SKU: {item.sku}</p>}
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
                      <h3 className="text-sm font-medium text-white mb-3">Payment Transactions</h3>
                      <div className="space-y-2">
                        {selectedOrder.payments.map((p) => {
                          const txStatus = TX_STATUS_CONFIG[p.status] || TX_STATUS_CONFIG.pending;
                          return (
                            <div key={p.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                              <div>
                                <p className="text-sm text-white">{p.gatewayName || p.gatewaySlug || 'Unknown Gateway'}</p>
                                {p.gatewayTxId && <p className="text-xs text-neutral-600 font-mono">TX: {p.gatewayTxId}</p>}
                                {p.paidAt && <p className="text-xs text-neutral-500">Paid: {new Date(p.paidAt).toLocaleString()}</p>}
                                {p.errorMessage && <p className="text-xs text-red-400">{p.errorMessage}</p>}
                              </div>
                              <div className="text-right">
                                <p className="text-sm text-white font-medium">{formatCurrency(p.amount)} {p.currency}</p>
                                <span className={`text-xs ${txStatus.color}`}>{txStatus.label}</span>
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
                      <h3 className="text-sm font-medium text-white mb-3">Status History</h3>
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
                      <h3 className="text-sm font-medium text-white mb-2">Shipping Address</h3>
                      <div className="text-sm text-neutral-400 space-y-1">
                        <p>{selectedOrder.shippingAddress.fullName}</p>
                        <p>{selectedOrder.shippingAddress.addressLine1}</p>
                        {selectedOrder.shippingAddress.addressLine2 && <p>{selectedOrder.shippingAddress.addressLine2}</p>}
                        <p>{selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.province}</p>
                        <p>{selectedOrder.shippingAddress.country} — {selectedOrder.shippingAddress.postalCode}</p>
                        {selectedOrder.shippingAddress.phone && <p>Tel: {selectedOrder.shippingAddress.phone}</p>}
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
