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
                ? 'bg-white text-black font-semibold'
                : 'bg-white/[0.03] border border-white/10 text-white/60 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
            <span className="ml-1.5 opacity-70">({experimentCounts[status] || 0})</span>
          </motion.button>
        ))}
      </div>
      <div className="relative w-full sm:w-64">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
        <input
          type="text"
          placeholder="Search..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-white/[0.04] border border-white/10 text-white placeholder:text-white/30 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-white/20 transition-all"
        />
      </div>
    </motion.div>
  );
}