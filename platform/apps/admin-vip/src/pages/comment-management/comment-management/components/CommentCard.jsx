// admin-vip/src/pages/comment-management/comment-management/components/CommentCard.jsx
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle,
  XCircle,
  Trash2,
  Package,
  Star,
  User,
  Clock,
} from 'lucide-react';

const CommentCard = ({
  comment,
  isSelected,
  onToggleSelect,
  onApprove,
  onReject,
  onDelete,
}) => {
  const { t, i18n } = useTranslation();
  const statusColor = {
    pending: "text-amber-400 bg-amber-400/10",
    approved: "text-emerald-400 bg-emerald-400/10",
    rejected: "text-red-400 bg-red-400/10",
  };

  return (
    <div
      className={`bg-white/[0.03] border border-white/10 rounded-xl p-5 transition-all hover:border-white/20 ${
        isSelected
          ? "ring-2 ring-indigo-500/30 border-indigo-500/40"
          : ""
      }`}
    >
      <div className="flex items-start gap-4">
        {/* Checkbox */}
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => onToggleSelect(comment.id)}
          className="mt-1 h-4 w-4 rounded border-neutral-600 bg-black/30 text-indigo-500 focus:ring-indigo-500/50"
        />

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColor[comment.status]}`}
            >
              {(() => {
                switch (comment.status) {
                  case "approved": return t('comments:statusApproved');
                  case "rejected": return t('comments:statusRejected');
                  default: return t('comments:statusPending');
                }
              })()}
            </span>
            {comment.productName && (
              <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                <Package className="w-3 h-3" /> {comment.productName}
              </span>
            )}
            {comment.rating && (
              <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />{" "}
                {comment.rating}
              </span>
            )}
          </div>

          <p className="text-neutral-200 text-sm leading-relaxed mb-3">
            {comment.comment}
          </p>

          <div className="flex items-center gap-4 text-xs text-neutral-600">
            <span className="inline-flex items-center gap-1">
              <User className="w-3 h-3" /> {comment.authorName || t('comments:anonymous')}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />{" "}
              {new Date(comment.createdAt).toLocaleDateString(i18n.language === 'fa' ? 'fa-IR' : 'en-US', {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {comment.status === "pending" && (
            <>
              <button
                onClick={() => onApprove(comment.id)}
                className="p-2 rounded-lg text-emerald-400 hover:bg-emerald-400/10 transition-colors"
                title={t('comments:actionApprove')}
              >
                <CheckCircle className="w-4 h-4" />
              </button>
              <button
                onClick={() => onReject(comment.id)}
                className="p-2 rounded-lg text-red-400 hover:bg-red-400/10 transition-colors"
                title={t('comments:actionReject')}
              >
                <XCircle className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            onClick={() => onDelete(comment.id)}
            className="p-2 rounded-lg text-neutral-600 hover:bg-red-400/10 hover:text-red-400 transition-colors"
            title={t('comments:actionDelete')}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default CommentCard;