// admin-vip/src/pages/comment-management/comment-management/components/CommentStats.jsx
import React from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare, AlertCircle, CheckCircle, XCircle } from 'lucide-react';

const CommentStats = ({ stats, activeFilter, onFilterChange }) => {
  const { t } = useTranslation();
  const tabs = [
    { key: "all", label: t('comments:statusAll'), count: stats.total, icon: MessageSquare },
    {
      key: "pending",
      label: t('comments:statusPending'),
      count: stats.pending,
      icon: AlertCircle,
    },
    {
      key: "approved",
      label: t('comments:statusApproved'),
      count: stats.approved,
      icon: CheckCircle,
    },
    {
      key: "rejected",
      label: t('comments:statusRejected'),
      count: stats.rejected,
      icon: XCircle,
    },
  ];

  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onFilterChange(tab.key)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeFilter === tab.key
              ? "bg-indigo-500/20 border border-indigo-500/50 text-indigo-300"
              : "bg-white/5 border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white"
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

export default CommentStats;