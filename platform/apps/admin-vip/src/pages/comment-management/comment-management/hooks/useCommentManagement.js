// admin-vip/src/pages/comment-management/comment-management/hooks/useCommentManagement.js
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getPendingReviews,
  getAllReviews,
  updateReviewStatus,
  deleteReview,
} from '../../../../services/adminApi';

export function useCommentManagement() {
  const { t } = useTranslation();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("pending");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Stats
  const stats = useMemo(() => {
    const pending = comments.filter((c) => c.status === "pending").length;
    const approved = comments.filter((c) => c.status === "approved").length;
    const rejected = comments.filter((c) => c.status === "rejected").length;
    return { pending, approved, rejected, total: comments.length };
  }, [comments]);

  // Filtered + searched comments
  const filteredComments = useMemo(() => {
    let result = [...comments];
    if (filter !== "all") {
      result = result.filter((c) => c.status === filter);
    }
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (c) =>
          c.authorName?.toLowerCase().includes(term) ||
          c.comment?.toLowerCase().includes(term) ||
          c.productName?.toLowerCase().includes(term)
      );
    }
    return result;
  }, [comments, filter, searchTerm]);

  // Load comments
  const loadSeqRef = useRef(0);
  const loadComments = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      let data;
      if (filter === 'all') {
        data = await getAllReviews('all');
      } else if (filter === 'pending') {
        data = await getPendingReviews();
      } else {
        data = await getAllReviews(filter);
      }
      if (seq !== loadSeqRef.current) return;
      setComments(data ?? []);
      setSelectedIds(new Set());
    } catch (err) {
      if (seq !== loadSeqRef.current) return;
      setError(err.message || t('comments:errorLoad'));
      setComments([]);
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }, [filter, t]);

  useEffect(() => {
    loadComments();
  }, [loadComments]);

  // Toggle single selection
  const handleToggleSelect = useCallback((id) => {
    setSelectedIds((prev) => {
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
      setSelectedIds(new Set(filteredComments.map((c) => c.id)));
    }
  };

  // Bulk actions
  const handleBulkApprove = async () => {
    const ids = Array.from(selectedIds);
    const results = await Promise.allSettled(
      ids.map((id) => updateReviewStatus(id, "approved"))
    );
    const succeeded = new Set(ids.filter((_, i) => results[i].status === "fulfilled"));
    if (succeeded.size > 0) {
      setComments((prev) =>
        prev.map((c) => (succeeded.has(c.id) ? { ...c, status: "approved" } : c))
      );
      setSelectedIds((prev) => new Set([...prev].filter((id) => !succeeded.has(id))));
    }
    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      setError(t('comments:errorBulkApprove', { err: failed.reason?.message || 'Partial failure' }));
    }
  };

  const handleBulkDelete = async () => {
    if (
      !window.confirm(
        t('comments:confirmBulkDelete', { count: selectedIds.size })
      )
    )
      return;
    const ids = Array.from(selectedIds);
    const results = await Promise.allSettled(ids.map((id) => deleteReview(id)));
    const succeeded = new Set(ids.filter((_, i) => results[i].status === "fulfilled"));
    if (succeeded.size > 0) {
      setComments((prev) => prev.filter((c) => !succeeded.has(c.id)));
      setSelectedIds((prev) => new Set([...prev].filter((id) => !succeeded.has(id))));
    }
    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      setError(t('comments:errorBulkDelete', { err: failed.reason?.message || 'Partial failure' }));
    }
  };

  // Single actions (with optimistic update)
  const handleApprove = async (id) => {
    try {
      await updateReviewStatus(id, "approved");
      setComments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: "approved" } : c))
      );
    } catch (err) {
      setError(t('comments:errorApprove', { err: err.message }));
    }
  };

  const handleReject = async (id) => {
    try {
      await updateReviewStatus(id, "rejected");
      setComments((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: "rejected" } : c))
      );
    } catch (err) {
      setError(t('comments:errorReject', { err: err.message }));
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm(t('comments:confirmDelete'))) return;
    try {
      await deleteReview(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
      setSelectedIds((prev) => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
    } catch (err) {
      setError(t('comments:errorDelete', { err: err.message }));
    }
  };

  return {
    // state
    comments,
    loading,
    error,
    filter,
    searchTerm,
    selectedIds,
    stats,
    filteredComments,
    // setters
    setFilter,
    setSearchTerm,
    // handlers
    handleToggleSelect,
    handleSelectAll,
    handleBulkApprove,
    handleBulkDelete,
    handleApprove,
    handleReject,
    handleDelete,
  };
}
