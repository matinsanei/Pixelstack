// admin-vip/src/pages/comment-management/comment-management/hooks/useCommentManagement.js
import { useState, useEffect, useMemo, useCallback } from 'react';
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
const loadComments = useCallback(async () => {
  setLoading(true);
  setError(null);
  try {
    let data;
    if (filter === 'all') {
      data = await getAllReviews('all');   // همه را بگیر
    } else if (filter === 'pending') {
      data = await getPendingReviews();    // فقط pending ها
    } else {
      // برای approved و rejected از getAllReviews با فیلتر status استفاده کن
      data = await getAllReviews(filter);
    }
    setComments(data ?? []);
    setSelectedIds(new Set());
  } catch (err) {
    setError(err.message || t('comments:errorLoad'));
    setComments([]);
  } finally {
    setLoading(false);
  }
}, [filter]);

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
    try {
      await Promise.all(
        Array.from(selectedIds).map((id) =>
          updateReviewStatus(id, "approved")
        )
      );
      setComments((prev) =>
        prev.map((c) =>
          selectedIds.has(c.id) ? { ...c, status: "approved" } : c
        )
      );
      setSelectedIds(new Set());
    } catch (err) {
      setError(t('comments:errorBulkApprove', { err: err.message }));
    }
  };

  const handleBulkDelete = async () => {
    if (
      !window.confirm(
        t('comments:confirmBulkDelete', { count: selectedIds.size })
      )
    )
      return;
    try {
      await Promise.all(
        Array.from(selectedIds).map((id) => deleteReview(id))
      );
      setComments((prev) => prev.filter((c) => !selectedIds.has(c.id)));
      setSelectedIds(new Set());
    } catch (err) {
      setError(t('comments:errorBulkDelete', { err: err.message }));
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