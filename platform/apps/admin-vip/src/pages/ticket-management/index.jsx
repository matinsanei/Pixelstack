import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { ticketApi } from '../../services/adminApi';

const STATUS_LABELS = {
  open: 'باز',
  in_progress: 'در حال بررسی',
  resolved: 'حل شده',
  closed: 'بسته شده',
};

const PRIORITY_LABELS = {
  low: 'پایین',
  medium: 'متوسط',
  high: 'بالا',
  urgent: 'فوری',
};

const STATUS_COLORS = {
  open: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  in_progress: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  closed: 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400',
};

const PRIORITY_COLORS = {
  low: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  medium: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  urgent: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

const TicketManagement = () => {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('open');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [ticketDetails, setTicketDetails] = useState(null);
  const [ticketComments, setTicketComments] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const LIMIT = 20;

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        limit: LIMIT,
        offset: (page - 1) * LIMIT,
      };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const result = await ticketApi.getTickets(params);
      setTickets(result?.data || []);
      setTotal(result?.total || 0);
    } catch (err) {
      setError(err.message || 'خطا در بارگذاری تیکت‌ها');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, page]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const loadTicketDetails = async (ticketId) => {
    setDetailLoading(true);
    try {
      const [detail, comments] = await Promise.all([
        ticketApi.getTicket(ticketId),
        ticketApi.getComments(ticketId),
      ]);
      setTicketDetails(detail);
      setTicketComments(Array.isArray(comments) ? comments : []);
    } catch (err) {
      console.error('Error loading ticket details:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSelectTicket = (ticket) => {
    setSelectedTicket(ticket);
    setTicketDetails(null);
    setTicketComments([]);
    setNewComment('');
    loadTicketDetails(ticket.id);
  };

  const handleStatusChange = async (ticketId, newStatus) => {
    setUpdatingStatus(true);
    try {
      await ticketApi.updateTicket(ticketId, { status: newStatus });
      setTickets(prev => prev.map(t => t.id === ticketId ? { ...t, status: newStatus } : t));
      if (ticketDetails?.id === ticketId) {
        setTicketDetails(prev => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      alert('خطا در تغییر وضعیت: ' + err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedTicket) return;
    setCommentLoading(true);
    try {
      const comment = await ticketApi.addComment(selectedTicket.id, newComment.trim(), true);
      setTicketComments(prev => [...prev, comment]);
      setNewComment('');
    } catch (err) {
      alert('خطا در ارسال پیام: ' + err.message);
    } finally {
      setCommentLoading(false);
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  const filteredTickets = searchTerm
    ? tickets.filter(t =>
        t.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.id?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : tickets;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16">
        <div className="p-6 max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-text-primary mb-2">مدیریت تیکت‌ها</h1>
            <p className="text-text-secondary">بررسی و پاسخ‌دهی به تیکت‌های پشتیبانی کاربران</p>
          </div>

          <div className="flex flex-col lg:flex-row gap-6">
            {/* Left Panel - Ticket List */}
            <div className="lg:w-2/5 flex flex-col gap-4">
              {/* Filters */}
              <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
                <input
                  type="text"
                  placeholder="جستجو در تیکت‌ها..."
                  className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                />
                <div className="flex gap-2 flex-wrap">
                  {['', 'open', 'in_progress', 'resolved', 'closed'].map(s => (
                    <button
                      key={s}
                      onClick={() => { setStatusFilter(s); setPage(1); }}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        statusFilter === s
                          ? 'bg-primary text-white'
                          : 'bg-background border border-border text-text-secondary hover:bg-border'
                      }`}
                    >
                      {s === '' ? 'همه' : STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 flex-wrap">
                  {['', 'low', 'medium', 'high', 'urgent'].map(p => (
                    <button
                      key={p}
                      onClick={() => { setPriorityFilter(p); setPage(1); }}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        priorityFilter === p
                          ? 'bg-primary text-white'
                          : 'bg-background border border-border text-text-secondary hover:bg-border'
                      }`}
                    >
                      {p === '' ? 'همه اولویت‌ها' : PRIORITY_LABELS[p]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ticket List */}
              <div className="bg-surface border border-border rounded-lg overflow-hidden">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <LoadingSpinner />
                  </div>
                ) : error ? (
                  <div className="p-4 text-red-600 dark:text-red-400">{error}</div>
                ) : filteredTickets.length === 0 ? (
                  <div className="text-center py-12 text-text-muted">
                    <p className="text-lg font-medium mb-1">تیکتی یافت نشد</p>
                    <p className="text-sm">فیلترها را تغییر دهید</p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredTickets.map(ticket => (
                      <button
                        key={ticket.id}
                        onClick={() => handleSelectTicket(ticket)}
                        className={`w-full text-right p-4 hover:bg-background transition-colors ${
                          selectedTicket?.id === ticket.id ? 'bg-background border-l-4 border-primary' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <span className="text-sm font-medium text-text-primary line-clamp-1">{ticket.subject}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${STATUS_COLORS[ticket.status] || STATUS_COLORS.open}`}>
                            {STATUS_LABELS[ticket.status] || ticket.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-text-muted">
                          <span className={`px-1.5 py-0.5 rounded ${PRIORITY_COLORS[ticket.priority] || PRIORITY_COLORS.medium}`}>
                            {PRIORITY_LABELS[ticket.priority] || ticket.priority}
                          </span>
                          <span>#{ticket.id?.slice(0, 8)}</span>
                          <span>{ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString('fa-IR') : ''}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                    <button
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="px-3 py-1 text-sm border border-border rounded hover:bg-background disabled:opacity-40"
                    >
                      قبلی
                    </button>
                    <span className="text-sm text-text-muted">{page} / {totalPages}</span>
                    <button
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="px-3 py-1 text-sm border border-border rounded hover:bg-background disabled:opacity-40"
                    >
                      بعدی
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Panel - Ticket Detail */}
            <div className="lg:flex-1 bg-surface border border-border rounded-lg">
              {!selectedTicket ? (
                <div className="flex items-center justify-center h-full py-24 text-text-muted">
                  <div className="text-center">
                    <svg className="w-16 h-16 mx-auto mb-4 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-lg font-medium">یک تیکت انتخاب کنید</p>
                  </div>
                </div>
              ) : detailLoading ? (
                <div className="flex items-center justify-center py-24">
                  <LoadingSpinner />
                </div>
              ) : (
                <div className="flex flex-col h-full">
                  {/* Ticket Header */}
                  <div className="p-4 border-b border-border">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h2 className="text-lg font-semibold text-text-primary">{ticketDetails?.subject || selectedTicket.subject}</h2>
                      <span className={`text-xs px-2 py-1 rounded-full whitespace-nowrap ${STATUS_COLORS[ticketDetails?.status || selectedTicket.status] || ''}`}>
                        {STATUS_LABELS[ticketDetails?.status || selectedTicket.status] || ''}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-text-muted mb-3">
                      <span>اولویت: <span className={`px-1.5 py-0.5 rounded ${PRIORITY_COLORS[ticketDetails?.priority || selectedTicket.priority]}`}>
                        {PRIORITY_LABELS[ticketDetails?.priority || selectedTicket.priority]}
                      </span></span>
                      <span>دسته‌بندی: {ticketDetails?.category || selectedTicket.category || '-'}</span>
                      <span>شناسه: #{selectedTicket.id?.slice(0, 8)}</span>
                    </div>
                    {/* Status Actions */}
                    <div className="flex gap-2 flex-wrap">
                      <span className="text-xs text-text-muted self-center">تغییر وضعیت:</span>
                      {['open', 'in_progress', 'resolved', 'closed'].map(s => (
                        <button
                          key={s}
                          onClick={() => handleStatusChange(selectedTicket.id, s)}
                          disabled={updatingStatus || (ticketDetails?.status || selectedTicket.status) === s}
                          className={`px-2 py-1 text-xs rounded border transition-colors disabled:opacity-50 ${
                            (ticketDetails?.status || selectedTicket.status) === s
                              ? 'bg-primary text-white border-primary'
                              : 'border-border text-text-secondary hover:bg-background'
                          }`}
                        >
                          {STATUS_LABELS[s]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Description */}
                  {ticketDetails?.description && (
                    <div className="p-4 border-b border-border">
                      <p className="text-sm font-medium text-text-primary mb-1">توضیحات:</p>
                      <p className="text-sm text-text-secondary">{ticketDetails.description}</p>
                    </div>
                  )}

                  {/* Comments */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    <p className="text-xs font-medium text-text-muted uppercase">پیام‌ها</p>
                    {ticketComments.length === 0 ? (
                      <p className="text-sm text-text-muted text-center py-4">هیچ پیامی وجود ندارد</p>
                    ) : (
                      ticketComments.map((comment, idx) => (
                        <div
                          key={comment.id || idx}
                          className={`p-3 rounded-lg text-sm ${
                            comment.isInternal
                              ? 'bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800'
                              : 'bg-background border border-border'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-medium text-text-primary">
                              {comment.authorName || 'کاربر'}
                              {comment.isInternal && <span className="mr-1 text-yellow-600 dark:text-yellow-400">(یادداشت داخلی)</span>}
                            </span>
                            <span className="text-xs text-text-muted">
                              {comment.createdAt ? new Date(comment.createdAt).toLocaleString('fa-IR') : ''}
                            </span>
                          </div>
                          <p className="text-text-secondary">{comment.content}</p>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add Comment */}
                  <form onSubmit={handleAddComment} className="p-4 border-t border-border">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newComment}
                        onChange={e => setNewComment(e.target.value)}
                        placeholder="یادداشت داخلی اضافه کنید..."
                        className="flex-1 px-3 py-2 text-sm border border-border rounded-md bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
                        disabled={commentLoading}
                      />
                      <button
                        type="submit"
                        disabled={commentLoading || !newComment.trim()}
                        className="px-4 py-2 bg-primary text-white text-sm rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {commentLoading ? '...' : 'ارسال'}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="mt-4 text-sm text-text-muted">
            مجموع {total} تیکت
          </div>
        </div>
      </div>
    </div>
  );
};

export default TicketManagement;
