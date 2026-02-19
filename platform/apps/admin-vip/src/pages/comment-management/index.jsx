import React, { useState, useEffect } from 'react';
import Header from '../../components/ui/Header';
import CommentCard from './components/CommentCard';
import CommentFilters from './components/CommentFilters';
import CommentStats from './components/CommentStats';
import LoadingSpinner from '../../components/LoadingSpinner';
import { getPendingReviews, getAllReviews, updateReviewStatus, deleteReview } from '../../services/adminApi';

/**
 * Comment Management - صفحه مدیریت کامنت‌های کاربران
 * این صفحه به ادمین اجازه می‌دهد کامنت‌های pending را مشاهده، تایید یا رد کند
 */
const CommentManagement = () => {
  const [comments, setComments] = useState([]);
  const [filteredComments, setFilteredComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('pending'); // 'pending', 'approved', 'rejected', 'all'
  const [searchTerm, setSearchTerm] = useState('');
  const [stats, setStats] = useState({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0
  });

  // بارگذاری کامنت‌ها
  const loadComments = async () => {
    setLoading(true);
    setError(null);
    try {
      let data;
      if (filter === 'all') {
        data = await getAllReviews();
      } else {
        data = await getPendingReviews(); // می‌تونیم این رو توسعه بدیم برای فیلترهای دیگه
      }
      setComments(data);
      calculateStats(data);
    } catch (err) {
      setError(err.message || 'خطا در بارگذاری کامنت‌ها');
      console.error('Error loading comments:', err);
    } finally {
      setLoading(false);
    }
  };

  // محاسبه آمار
  const calculateStats = (data) => {
    const pending = data.filter(c => c.status === 'pending').length;
    const approved = data.filter(c => c.status === 'approved').length;
    const rejected = data.filter(c => c.status === 'rejected').length;
    
    setStats({
      pending,
      approved,
      rejected,
      total: data.length
    });
  };

  // فیلتر کردن کامنت‌ها
  useEffect(() => {
    let filtered = [...comments];

    // فیلتر بر اساس وضعیت
    if (filter !== 'all') {
      filtered = filtered.filter(c => c.status === filter);
    }

    // فیلتر بر اساس جستجو
    if (searchTerm.trim()) {
      filtered = filtered.filter(c => 
        c.authorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.comment.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredComments(filtered);
  }, [comments, filter, searchTerm]);

  // بارگذاری اولیه
  useEffect(() => {
    loadComments();
  }, [filter]);

  // تایید کامنت
  const handleApprove = async (reviewId) => {
    try {
      await updateReviewStatus(reviewId, 'approved');
      setComments(prev => prev.map(c => 
        c._id === reviewId ? { ...c, status: 'approved' } : c
      ));
    } catch (err) {
      alert('خطا در تایید کامنت: ' + err.message);
    }
  };

  // رد کامنت
  const handleReject = async (reviewId) => {
    try {
      await updateReviewStatus(reviewId, 'rejected');
      setComments(prev => prev.map(c => 
        c._id === reviewId ? { ...c, status: 'rejected' } : c
      ));
    } catch (err) {
      alert('خطا در رد کامنت: ' + err.message);
    }
  };

  // حذف کامنت
  const handleDelete = async (reviewId) => {
    if (!window.confirm('آیا مطمئن هستید که می‌خواهید این کامنت را حذف کنید؟')) {
      return;
    }
    
    try {
      await deleteReview(reviewId);
      setComments(prev => prev.filter(c => c._id !== reviewId));
    } catch (err) {
      alert('خطا در حذف کامنت: ' + err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="pt-16">
        <div className="p-6 max-w-7xl mx-auto">
          {/* Page Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-text-primary mb-2">مدیریت نظرات</h1>
            <p className="text-text-secondary">مدیریت و بررسی نظرات ثبت شده توسط کاربران</p>
          </div>

      {/* Stats */}
      <CommentStats stats={stats} />

      {/* Filters */}
      <CommentFilters 
        filter={filter}
        setFilter={setFilter}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
      />

      {/* Error */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Comments List */}
      <div className="space-y-4">
        {filteredComments.length === 0 ? (
          <div className="text-center py-16 bg-surface border border-border rounded-lg">
            <svg className="w-16 h-16 mx-auto mb-4 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <p className="text-text-primary text-lg font-medium mb-2">نظری یافت نشد</p>
            <p className="text-text-muted text-sm">
              {filter !== 'all' ? `هیچ نظر ${filter === 'pending' ? 'در انتظار تایید' : filter === 'approved' ? 'تایید شده' : 'رد شده'}ای وجود ندارد` : 'هنوز نظری ثبت نشده است'}
            </p>
          </div>
        ) : (
          filteredComments.map(comment => (
            <CommentCard
              key={comment._id}
              comment={comment}
              onApprove={handleApprove}
              onReject={handleReject}
              onDelete={handleDelete}
            />
          ))
        )}
      </div>

      {/* Results Count */}
      {filteredComments.length > 0 && (
        <div className="mt-6 text-center text-sm text-text-muted">
          نمایش {filteredComments.length} نظر از {comments.length} نظر
        </div>
      )}
        </div>
      </div>
    </div>
  );
};

export default CommentManagement;
