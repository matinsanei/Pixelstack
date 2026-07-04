import React from 'react';
import { motion } from 'framer-motion';
import { Search } from 'lucide-react';

const filters = ['all', 'running', 'paused', 'draft'];

export default function FilterBar({ filter, setFilter, searchTerm, setSearchTerm, experimentCounts }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        {filters.map((status) => (
          <motion.button
            key={status}
            whileTap={{ scale: 0.96 }}
            onClick={() => setFilter(status)}
            className={`relative px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              filter === status
                ? 'bg-[var(--color-primary)] text-white shadow-lg shadow-[var(--color-primary)]/20'
                : 'bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)]'
            }`}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
            <span className="ml-1.5 opacity-70">({experimentCounts[status] || 0})</span>
          </motion.button>
        ))}
      </div>
      <div className="relative w-full sm:w-64">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-muted-foreground)]" />
        <input
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)] transition-all"
        />
      </div>
    </motion.div>
  );
}