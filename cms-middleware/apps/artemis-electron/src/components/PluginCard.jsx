// src/components/PluginCard.jsx
import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';

const cardVariants = {
  rest: { scale: 1 },
  hover: { scale: 1.02, transition: { duration: 0.3, ease: "easeOut" } }
};

export default function PluginCard({ plugin, onViewDetails, onDelete, onCardClick }) {
  const isInstalled = !!(plugin.sourceType && plugin.registeredAt);

  const handleCardClick = (e) => {
    // اگر کلیک روی هیچ دکمه‌ای نباشد، عملیات کلیک کارت را اجرا کن
    if (e.target.closest('button')) return;
    onCardClick && onCardClick(plugin);
  };

  const handleViewDetails = (e) => {
    e.stopPropagation();
    onViewDetails && onViewDetails(plugin);
  };

  const handlePrimaryAction = (e) => {
    e.stopPropagation();
    if (isInstalled) {
      window.location.href = `/component-vault?pluginId=${plugin.id}`;
    } else {
      window.location.href = `/plugin-installer?pluginId=${plugin.id}`;
    }
  };

  return (
    <motion.div
      variants={cardVariants}
      initial="rest"
      whileHover="hover"
      whileTap={{ scale: 0.98 }}
      onClick={handleCardClick}
      className="group relative w-full cursor-pointer overflow-hidden rounded-md border border-white/[0.08] bg-white/[0.04] p-4 sm:p-5 hover:bg-white/[0.06] hover:border-white/[0.14] transition-all flex flex-col h-full"
    >
      <div className="relative z-10 flex flex-col h-full">
        {/* Header */}
        <div className="flex justify-between items-start mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-[#F5F5F7] truncate tracking-tight">
              {plugin.displayName || plugin.name}
            </h3>
            <p className="text-xs text-white/50 mt-1">v{plugin.version}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
              plugin.verified
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-white/5 text-white/40 border border-white/10'
            }`}
          >
            {plugin.verified && <Sparkles className="w-3 h-3" />}
            {plugin.verified ? 'Verified' : 'Community'}
          </span>
        </div>

        {/* Description */}
        <div className="flex-1 mb-4">
          <p className="text-sm text-white/60 line-clamp-2 leading-relaxed">
            {plugin.description}
          </p>
        </div>

        {/* Buttons – stopPropagation prevents card click */}
        <div className="flex items-center justify-between pt-3 border-t border-white/[0.08]">
          <motion.button
            whileHover={{ x: 2 }}
            onClick={handleViewDetails}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-white/70 hover:text-white transition-colors"
          >
            Details
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handlePrimaryAction}
            className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-semibold rounded-md text-black bg-white hover:bg-white/90 transition-all duration-200"
          >
            {isInstalled ? 'Add Instance' : 'Install'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}