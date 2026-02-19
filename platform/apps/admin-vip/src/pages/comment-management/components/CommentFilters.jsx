import React from 'react';

/**
 * CommentFilters - فیلترها و جستجوی کامنت‌ها
 */
const CommentFilters = ({ filter, setFilter, searchTerm, setSearchTerm }) => {
  const filters = [
    { 
      value: 'all', 
      label: 'همه',
      iconPath: 'M4 6h16M4 12h16M4 18h16'
    },
    { 
      value: 'pending', 
      label: 'در انتظار تایید',
      iconPath: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z'
    },
    { 
      value: 'approved', 
      label: 'تایید شده',
      iconPath: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'
    },
    { 
      value: 'rejected', 
      label: 'رد شده',
      iconPath: 'M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z'
    }
  ];

  return (
    <div className="mb-6 space-y-4">
      {/* Filter Buttons */}
      <div className="flex items-center gap-3 flex-wrap">
        {filters.map(f => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-2.5 rounded-lg font-medium text-sm transition-all duration-200 flex items-center gap-2 ${
              filter === f.value
                ? 'bg-primary text-primary-foreground shadow-md scale-105'
                : 'bg-surface text-text-primary border border-border hover:border-primary/50 hover:shadow-sm'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={f.iconPath} />
            </svg>
            <span>{f.label}</span>
          </button>
        ))}
      </div>

      {/* Search Box */}
      <div className="relative">
        <div className="absolute right-4 top-1/2 transform -translate-y-1/2 text-text-muted">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="جستجو در نام کاربر یا متن نظر..."
          className="w-full pr-12 pl-4 py-3 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary bg-surface text-text-primary placeholder:text-text-muted transition-all duration-200"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute left-4 top-1/2 transform -translate-y-1/2 text-text-muted hover:text-text-primary transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default CommentFilters;
