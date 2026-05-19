import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, CheckCircle, XCircle, Trash2, MessageSquare, AlertCircle, Package, Star, User, Clock, ChevronDown } from 'lucide-react';
import Header from '../../components/ui/Header';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getPendingReviews, getAllReviews, updateReviewStatus, deleteReview } from '../../services/adminApi';

// ----------------------------------------------------------------------
// Stats bar
// ----------------------------------------------------------------------
const CommentStats = ({ stats, activeFilter, onFilterChange }) => {
  const tabs = [
    { key: 'all', label: 'All', count: stats.total, icon: MessageSquare },
    { key: 'pending', label: 'Pending', count: stats.pending, icon: AlertCircle },
    { key: 'approved', label: 'Approved', count: stats.approved, icon: CheckCircle },
    { key: 'rejected', label: 'Rejected', count: stats.rejected, icon: XCircle },
  ];

  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {tabs.map(tab => (
        <button
          key={tab.key}
          onClick={() => onFilterChange(tab.key)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeFilter === tab.key
              ? 'bg-indigo-500/20 border border-indigo-500/50 text-indigo-300'
              : 'bg-white/5 border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white'
          }`}
        >
          <tab.icon className="w-4 h-4" />
          {tab.label}
          <span className="ml-1 text-xs text-neutral-500">({tab.count})</span>
        </button>
      ))}
    </div>
  );
};

// ----------------------------------------------------------------------
// Single comment card
// ----------------------------------------------------------------------
const CommentCard = ({ comment, isSelected, onToggleSelect, onApprove, onReject, onDelete }) => {
  const statusColor = {
    pending: 'text-amber-400 bg-amber-400/10',
    approved: 'text-emerald-400 bg-emerald-400/10',
    rejected: 'text-red-400 bg-red-400/10',
  };

  return (
    <div className={`bg-white/[0.03] border border-white/10 rounded-xl p-5 transition-all hover:border-white/20 ${isSelected ? 'ring-2 ring-indigo-500/30 border-indigo-500/40' : ''}`}>
      <div className="flex items-start gap-4">
        {/* Checkbox */}
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(comment._id)}
          className="mt-1 h-4 w-4 rounded border-neutral-600 bg-black/30 text-indigo-500 focus:ring-indigo-500/50"
        />

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor[comment.status]}`}>
              {comment.status}
            </span>
            {comment.productName && (
              <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                <Package className="w-3 h-3" /> {comment.productName}
              </span>
            )}
            {comment.rating && (
              <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {comment.rating}
              </span>
            )}
          </div>

          <p className="text-neutral-200 text-sm leading-relaxed mb-3">{comment.comment}</p>

          <div className="flex items-center gap-4 text-xs text-neutral-600">
            <span className="inline-flex items-center gap-1">
              <User className="w-3 h-3" /> {comment.authorName || 'Anonymous'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" /> {new Date(comment.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {comment.status === 'pending' && (
            <>
              <button
                onClick={() => onApprove(comment._id)}
                className="p-2 rounded-lg text-emerald-400 hover:bg-emerald-400/10 transition-colors"
                title="Approve"
              >
                <CheckCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => onReject(comment._id)}
                className="p-2 rounded-lg text-red-400 hover:bg-red-400/10 transition-colors"
                title="Reject"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            onClick={() => onDelete(comment._id)}
            className="p-2 rounded-lg text-neutral-600 hover:bg-red-400/10 hover:text-red-400 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// Main Comment Management Page
// ----------------------------------------------------------------------
const CommentManagement = () => {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Stats
  const stats = useMemo(() => {
    const pending = comments.filter(c => c.status === 'pending').length;
    const approved = comments.filter(c => c.status === 'approved').length;
    const rejected = comments.filter(c => c.status === 'rejected').length;
    return { pending, approved, rejected, total: comments.length };
  }, [comments]);

  // Filtered + searched comments
  const filteredComments = useMemo(() => {
    let result = [...comments];
    if (filter !== 'all') {
      result = result.filter(c => c.status === filter);
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(c =>
        c.authorName?.toLowerCase().includes(term) ||
        c.comment?.toLowerCase().includes(term) ||
        c.productName?.toLowerCase().includes(term)
      );
    }
    return result;
  }, [comments, filter, searchTerm]);

  // Load comments
  const loadComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = filter === 'all' ? await getAllReviews() : await getPendingReviews(); // adapt if API supports filter
      setComments(data);
      setSelectedIds(new Set()); // clear selection on reload
    } catch (err) {
      setError(err.message || 'Failed to load comments');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  // Toggle single selection
  const handleToggleSelect = useCallback((id) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  }, []);

  // Select / deselect all visible
  const handleSelectAll = () => {
    if (selectedIds.size === filteredComments.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredComments.map(c => c._id)));
    }
  };

  // Bulk actions
  const handleBulkApprove = async () => {
    try {
      await Promise.all(Array.from(selectedIds).map(id => updateReviewStatus(id, 'approved')));
      setComments(prev => prev.map(c => selectedIds.has(c._id) ? { ...c, status: 'approved' } : c));
      setSelectedIds(new Set());
    } catch (err) {
      setError('Bulk approve failed: ' + err.message);
    }
  };

  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${selectedIds.size} selected comment(s)? This cannot be undone.`)) return;
    try {
      await Promise.all(Array.from(selectedIds).map(id => deleteReview(id)));
      setComments(prev => prev.filter(c => !selectedIds.has(c._id)));
      setSelectedIds(new Set());
    } catch (err) {
      setError('Bulk delete failed: ' + err.message);
    }
  };

  // Single actions (with optimistic update)
  const handleApprove = async (id) => {
    try {
      await updateReviewStatus(id, 'approved');
      setComments(prev => prev.map(c => c._id === id ? { ...c, status: 'approved' } : c));
    } catch (err) {
      setError('Approve failed: ' + err.message);
    }
  };

  const handleReject = async (id) => {
    try {
      await updateReviewStatus(id, 'rejected');
      setComments(prev => prev.map(c => c._id === id ? { ...c, status: 'rejected' } : c));
    } catch (err) {
      setError('Reject failed: ' + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this comment permanently?')) return;
    try {
      await deleteReview(id);
      setComments(prev => prev.filter(c => c._id !== id));
      setSelectedIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
    } catch (err) {
      setError('Delete failed: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black ">
      <Header />
      <div className="p-6 max-w-7xl mx-auto pt-24">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-white tracking-tight">Comment Moderation</h1>
          <p className="text-neutral-500 mt-1 text-sm">Review, approve, and manage customer comments across your store.</p>
        </div>

        {/* Stats tabs */}
        <CommentStats stats={stats} activeFilter={filter} onFilterChange={setFilter} />

        {/* Search & Bulk actions */}
        <div className="flex flex-wrap items-center gap-4 mb-6">
          <div className="relative flex-1 min-w-[250px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              placeholder="Search comments, authors, or products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
            />
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-neutral-400">{selectedIds.size} selected</span>
              <button
                onClick={handleBulkApprove}
                className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm rounded-lg hover:bg-emerald-500/20 transition-colors inline-flex items-center gap-1"
              >
                <CheckCircle className="w-4 h-4" /> Approve
              </button>
              <button
                onClick={handleBulkDelete}
                className="px-3 py-2 bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg hover:bg-red-500/20 transition-colors inline-flex items-center gap-1"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          )}
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Select all bar (if items exist) */}
        {filteredComments.length > 0 && (
          <div className="flex items-center gap-2 mb-4 text-sm text-neutral-500">
            <input
              type="checkbox"
              checked={selectedIds.size === filteredComments.length}
              onChange={handleSelectAll}
              className="h-4 w-4 rounded border-neutral-600 bg-black/30 text-indigo-500 focus:ring-indigo-500/50"
            />
            <span>Select all ({filteredComments.length})</span>
          </div>
        )}

        {/* Comments list */}
        <div className="space-y-4">
          {filteredComments.length === 0 ? (
            <div className="text-center py-24 bg-white/[0.02] border border-white/10 rounded-xl">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-neutral-600" />
              <p className="text-neutral-400 text-lg font-medium">No comments found</p>
              <p className="text-neutral-600 text-sm mt-1">
                {searchTerm ? 'Try a different search term.' : 'Nothing to moderate in this category.'}
              </p>
            </div>
          ) : (
            filteredComments.map(comment => (
              <CommentCard
                key={comment._id}
                comment={comment}
                isSelected={selectedIds.has(comment._id)}
                onToggleSelect={handleToggleSelect}
                onApprove={handleApprove}
                onReject={handleReject}
                onDelete={handleDelete}
              />
            ))
          )}
        </div>

        {/* Footer count */}
        {filteredComments.length > 0 && (
          <div className="mt-6 text-center text-sm text-neutral-600">
            Showing {filteredComments.length} of {comments.length} comments
          </div>
        )}
      </div>
    </div>
  );
};

export default CommentManagement;