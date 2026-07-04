// admin-vip/src/pages/comment-management/comment-management/components/EmptyState.jsx
import React from 'react';
import { MessageSquare } from 'lucide-react';

const EmptyState = ({ searchTerm }) => {
  return (
    <div className="text-center py-24 bg-white/[0.02] border border-white/10 rounded-xl">
      <MessageSquare className="w-12 h-12 mx-auto mb-4 text-neutral-600" />
      <p className="text-neutral-400 text-lg font-medium">
        No comments found
      </p>
      <p className="text-neutral-600 text-sm mt-1">
        {searchTerm
          ? "Try a different search term."
          : "Nothing to moderate in this category."}
      </p>
    </div>
  );
};

export default EmptyState;