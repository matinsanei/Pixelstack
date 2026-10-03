// admin-vip/src/pages/comment-management/comment-management/components/SearchBar.jsx
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Search, CheckCircle, Trash2 } from 'lucide-react';

const SearchBar = ({
  searchTerm,
  onSearchChange,
  selectedCount,
  onBulkApprove,
  onBulkDelete,
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-4 mb-6">
      <div className="relative flex-1 min-w-[250px]">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600" />
        <input
          type="text"
          placeholder={t('comments:searchPlaceholder')}
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all"
        />
      </div>

      {selectedCount > 0 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-neutral-400">
            {t('comments:selected', { count: selectedCount })}
          </span>
          <button
            onClick={onBulkApprove}
            className="px-3 py-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm rounded-lg hover:bg-emerald-500/20 transition-colors inline-flex items-center gap-1"
          >
            <CheckCircle className="w-4 h-4" /> {t('comments:actionApprove')}
          </button>
          <button
            onClick={onBulkDelete}
            className="px-3 py-2 bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg hover:bg-red-500/20 transition-colors inline-flex items-center gap-1"
          >
            <Trash2 className="w-4 h-4" /> {t('comments:actionDelete')}
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchBar;