// admin-vip/src/pages/comment-management/comment-management/components/EmptyState.jsx
import React from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare } from 'lucide-react';

const EmptyState = ({ searchTerm }) => {
  const { t } = useTranslation();
  return (
    <div className="text-center py-24 bg-white/[0.02] border border-white/10 rounded-xl">
      <MessageSquare className="w-12 h-12 mx-auto mb-4 text-neutral-600" />
      <p className="text-neutral-400 text-lg font-medium">
        {t('comments:emptyTitle')}
      </p>
      <p className="text-neutral-600 text-sm mt-1">
        {searchTerm
          ? t('comments:emptySearch')
          : t('comments:emptyCategory')}
      </p>
    </div>
  );
};

export default EmptyState;