import React, { useState, useEffect, useCallback } from 'react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { ticketApi } from '../../services/adminApi';
import {
  Search,
  Ticket,
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Send,
  Lock,
} from 'lucide-react';

// ─── Status & Priority maps ──────────────────────────────────────────
const STATUS = {
  open: { label: 'Open', icon: AlertCircle, color: 'text-amber-400 bg-amber-400/10 border-amber-400/20' },
  in_progress: { label: 'In Progress', icon: Clock, color: 'text-blue-400 bg-blue-400/10 border-blue-400/20' },
  resolved: { label: 'Resolved', icon: CheckCircle2, color: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20' },
  closed: { label: 'Closed', icon: XCircle, color: 'text-neutral-500 bg-neutral-500/10 border-neutral-500/20' },
};

const PRIORITY = {
  low: { label: 'Low', color: 'text-neutral-400 bg-neutral-500/10' },
  medium: { label: 'Medium', color: 'text-blue-400 bg-blue-400/10' },
  high: { label: 'High', color: 'text-orange-400 bg-orange-400/10' },
  urgent: { label: 'Urgent', color: 'text-red-400 bg-red-400/10' },
};

// ─── Ticket Management Component ─────────────────────────────────────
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

  // ─── Data fetching ──────────────────────────────────────────────────
  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { limit: LIMIT, offset: (page - 1) * LIMIT };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const result = await ticketApi.getTickets(params);
      setTickets(result?.data || []);
      setTotal(result?.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load tickets');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter, page]);

  useEffect(() => { loadTickets(); }, [loadTickets]);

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

  // ─── Ticket selection ──────────────────────────────────────────────
  const handleSelectTicket = (ticket) => {
    setSelectedTicket(ticket);
    setTicketDetails(null);
    setTicketComments([]);
    setNewComment('');
    loadTicketDetails(ticket.id);
  };

  // ─── Status change ─────────────────────────────────────────────────
  const handleStatusChange = async (ticketId, newStatus) => {
    setUpdatingStatus(true);
    try {
      await ticketApi.updateTicket(ticketId, { status: newStatus });
      setTickets(prev => prev.map(t => t.id === ticketId ? { ...t, status: newStatus } : t));
      if (ticketDetails?.id === ticketId) {
        setTicketDetails(prev => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      setError('Failed to update status: ' + err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  // ─── Add internal note ─────────────────────────────────────────────
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedTicket) return;
    setCommentLoading(true);
    try {
      const comment = await ticketApi.addComment(selectedTicket.id, newComment.trim(), true);
      setTicketComments(prev => [...prev, comment]);
      setNewComment('');
    } catch (err) {
      setError('Failed to send note: ' + err.message);
    } finally {
      setCommentLoading(false);
    }
  };

  // ─── Derived data ──────────────────────────────────────────────────
  const totalPages = Math.ceil(total / LIMIT);
  const filteredTickets = searchTerm
    ? tickets.filter(t =>
        t.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.id?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : tickets;

  // ─── Render ────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-black">
      <Header />
      <div className="p-6 max-w-[1600px] mx-auto pt-24">
        {/* Page header */}
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-white tracking-tight">Ticket Management</h1>
          <p className="text-neutral-500 text-sm mt-1">Review and respond to customer support requests.</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── Left Panel: Filters & List ──────────────────────────── */}
          <div className="lg:w-2/5 flex flex-col gap-4">
            {/* Filters */}
            <div className="bg-white/[0.03] border border-white/10 rounded-xl p-4 space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
                <input
                  type="text"
                  placeholder="Search tickets..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                />
              </div>

              {/* Status filter pills */}
              <div className="flex flex-wrap gap-2">
                {['', 'open', 'in_progress', 'resolved', 'closed'].map(s => (
                  <button
                    key={s}
                    onClick={() => { setStatusFilter(s); setPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      statusFilter === s
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                        : 'bg-white/5 border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {s === '' ? 'All' : STATUS[s]?.label || s}
                  </button>
                ))}
              </div>

              {/* Priority filter pills */}
              <div className="flex flex-wrap gap-2">
                {['', 'low', 'medium', 'high', 'urgent'].map(p => (
                  <button
                    key={p}
                    onClick={() => { setPriorityFilter(p); setPage(1); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      priorityFilter === p
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                        : 'bg-white/5 border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {p === '' ? 'All Priorities' : PRIORITY[p]?.label || p}
                  </button>
                ))}
              </div>
            </div>

            {/* Ticket list */}
            <div className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden flex flex-col">
              {loading ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner />
                </div>
              ) : error ? (
                <div className="p-4 text-red-400">{error}</div>
              ) : filteredTickets.length === 0 ? (
                <div className="text-center py-12 text-neutral-500">
                  <Ticket className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-lg font-medium">No tickets found</p>
                  <p className="text-sm">Try adjusting your filters.</p>
                </div>
              ) : (
                <div className="divide-y divide-white/5">
                  {filteredTickets.map(ticket => (
                    <button
                      key={ticket.id}
                      onClick={() => handleSelectTicket(ticket)}
                      className={`w-full text-left p-4 hover:bg-white/5 transition-colors ${
                        selectedTicket?.id === ticket.id ? 'bg-white/5 border-l-2 border-indigo-500' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="text-sm font-medium text-white line-clamp-1">{ticket.subject}</span>
                        <span className={`text-xs px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${STATUS[ticket.status]?.color || STATUS.open.color}`}>
                          {React.createElement(STATUS[ticket.status]?.icon || AlertCircle, { className: 'w-3 h-3' })}
                          {STATUS[ticket.status]?.label || ticket.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-neutral-500 mt-1">
                        <span className={`px-1.5 py-0.5 rounded ${PRIORITY[ticket.priority]?.color || PRIORITY.medium.color}`}>
                          {PRIORITY[ticket.priority]?.label || ticket.priority}
                        </span>
                        <span>#{ticket.id?.slice(0, 8)}</span>
                        <span>{ticket.createdAt ? new Date(ticket.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-white/10 mt-auto">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="p-1.5 rounded-lg border border-white/10 text-neutral-400 hover:bg-white/5 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-neutral-500">{page} / {totalPages}</span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="p-1.5 rounded-lg border border-white/10 text-neutral-400 hover:bg-white/5 disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Right Panel: Ticket Detail ──────────────────────────── */}
          <div className="lg:flex-1 bg-white/[0.03] border border-white/10 rounded-xl">
            {!selectedTicket ? (
              <div className="flex flex-col items-center justify-center h-full py-24 text-neutral-500">
                <Ticket className="w-16 h-16 mb-4 opacity-30" />
                <p className="text-lg font-medium">Select a ticket</p>
              </div>
            ) : detailLoading ? (
              <div className="flex justify-center py-24">
                <LoadingSpinner />
              </div>
            ) : (
              <div className="flex flex-col h-full">
                {/* Ticket header */}
                <div className="p-4 border-b border-white/10">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <h2 className="text-lg font-semibold text-white">{ticketDetails?.subject || selectedTicket.subject}</h2>
                    <span className={`text-xs px-2 py-1 rounded-full inline-flex items-center gap-1 ${STATUS[ticketDetails?.status || selectedTicket.status]?.color || STATUS.open.color}`}>
                      {React.createElement(STATUS[ticketDetails?.status]?.icon || AlertCircle, { className: 'w-3 h-3' })}
                      {STATUS[ticketDetails?.status]?.label || ''}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-neutral-500 mb-3">
                    <span className="flex items-center gap-1">
                      <ArrowUpDown className="w-3 h-3" />
                      Priority: <span className={`px-1.5 py-0.5 rounded ${PRIORITY[ticketDetails?.priority || selectedTicket.priority]?.color || PRIORITY.medium.color}`}>{PRIORITY[ticketDetails?.priority]?.label || selectedTicket.priority}</span>
                    </span>
                    <span>Category: {ticketDetails?.category || selectedTicket.category || '—'}</span>
                    <span>ID: #{selectedTicket.id?.slice(0, 8)}</span>
                  </div>
                  {/* Status change buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-neutral-500">Change status:</span>
                    {Object.keys(STATUS).map(s => (
                      <button
                        key={s}
                        onClick={() => handleStatusChange(selectedTicket.id, s)}
                        disabled={updatingStatus || (ticketDetails?.status || selectedTicket.status) === s}
                        className={`px-2.5 py-1 text-xs rounded-lg border transition-colors disabled:opacity-40 ${
                          (ticketDetails?.status || selectedTicket.status) === s
                            ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                            : 'border-white/10 text-neutral-400 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {STATUS[s].label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Description */}
                {ticketDetails?.description && (
                  <div className="p-4 border-b border-white/10">
                    <p className="text-xs font-medium text-neutral-400 mb-1 uppercase tracking-wider">Description</p>
                    <p className="text-sm text-neutral-200">{ticketDetails.description}</p>
                  </div>
                )}

                {/* Comments */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" /> Internal Notes
                  </p>
                  {ticketComments.length === 0 ? (
                    <p className="text-sm text-neutral-600 text-center py-4">No notes yet.</p>
                  ) : (
                    ticketComments.map((comment, idx) => (
                      <div
                        key={comment.id || idx}
                        className={`p-3 rounded-lg text-sm border ${
                          comment.isInternal
                            ? 'bg-amber-400/5 border-amber-400/10'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-neutral-300 flex items-center gap-1">
                            {comment.authorName || 'User'}
                            {comment.isInternal && <Lock className="w-3 h-3 text-amber-400" />}
                          </span>
                          <span className="text-xs text-neutral-600">
                            {comment.createdAt ? new Date(comment.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                          </span>
                        </div>
                        <p className="text-neutral-300">{comment.content}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* Add internal note */}
                <form onSubmit={handleAddComment} className="p-4 border-t border-white/10">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      placeholder="Add an internal note..."
                      className="flex-1 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
                      disabled={commentLoading}
                    />
                    <button
                      type="submit"
                      disabled={commentLoading || !newComment.trim()}
                      className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                    >
                      <Send className="w-4 h-4" />
                      {commentLoading ? 'Sending…' : 'Note'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Total count */}
        <div className="mt-4 text-sm text-neutral-600">
          {total} ticket{total !== 1 ? 's' : ''} total
        </div>
      </div>
    </div>
  );
};

export default TicketManagement;