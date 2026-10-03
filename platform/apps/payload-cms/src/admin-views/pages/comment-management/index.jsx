// admin-vip/src/pages/comment-management/index.jsx
import React from 'react';
import { useTranslation } from 'react-i18next';
import EmbeddedHeader from "../../shared/EmbeddedHeader";
import LoadingSpinner from "../../shared/LoadingSpinner";
import {
  CommentStats,
  CommentCard,
  SearchBar,
  EmptyState,
  useCommentManagement,
} from './comment-management/index';

const CommentManagement = () => {
  const { t } = useTranslation();
  const {
    loading,
    error,
    filter,
    searchTerm,
    selectedIds,
    stats,
    filteredComments,
    setFilter,
    setSearchTerm,
    handleToggleSelect,
    handleSelectAll,
    handleBulkApprove,
    handleBulkDelete,
    handleApprove,
    handleReject,
    handleDelete,
  } = useCommentManagement();

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <EmbeddedHeader />
      <div className="p-6 max-w-7xl mx-auto pt-24">
        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-white tracking-tight">
            {t('comments:title')}
          </h1>
          <p className="text-neutral-500 mt-1 text-sm">
            {t('comments:subtitle')}
          </p>
        </div>

        {/* Stats tabs */}
        <CommentStats
          stats={stats}
          activeFilter={filter}
          onFilterChange={setFilter}
        />

        {/* Search & Bulk actions */}
        <SearchBar
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          selectedCount={selectedIds.size}
          onBulkApprove={handleBulkApprove}
          onBulkDelete={handleBulkDelete}
        />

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
            <span>{t('comments:selectAll', { count: filteredComments.length })}</span>
          </div>
        )}

        {/* Comments list */}
        <div className="space-y-4">
          {filteredComments.length === 0 ? (
            <EmptyState searchTerm={searchTerm} />
          ) : (
            filteredComments.map((comment) => (
              <CommentCard
                key={comment.id}
                comment={comment}
                isSelected={selectedIds.has(comment.id)}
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
            {t('comments:showing', { shown: filteredComments.length, total: stats.total })}
          </div>
        )}
      </div>
    </div>
  );
};

export default CommentManagement;