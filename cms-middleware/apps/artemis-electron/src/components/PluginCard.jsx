// src/components/PluginCard.jsx
import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';

// افکت hover مشابه Squishy Card
const cardVariants = {
  rest: { scale: 1 },
  hover: { scale: 1.02, transition: { duration: 0.3, ease: "easeOut" } }
};

export default function PluginCard({ plugin, onViewDetails, onDelete }) {
  const isInstalled = !!(plugin.sourceType && plugin.registeredAt);

  const handlePrimaryAction = () => {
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
      // Glass card با یک لایه نیمه‌شفاف سفید و blur زمینه
      className="group relative w-full cursor-pointer overflow-hidden rounded-3xl border border-white/[0.1] bg-white/[0.05] backdrop-blur-xl p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] transition-shadow duration-300 flex flex-col h-full"
    >
      {/* لایه بالایی Glass */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.06] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      {/* محتوای کارت */}
      <div className="relative z-10 flex flex-col h-full">
        {/* هدر کارت */}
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

        {/* توضیحات */}
        <div className="flex-1 mb-4">
          <p className="text-sm text-white/60 line-clamp-2 leading-relaxed">
            {plugin.description}
          </p>
        </div>

        {/* دکمه‌ها */}
        <div className="flex items-center justify-between pt-3 border-t border-white/[0.08]">
          <motion.button
            whileHover={{ x: 2 }}
            onClick={onViewDetails}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors"
          >
            Details
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={handlePrimaryAction}
            className="inline-flex items-center justify-center px-4 py-1.5 text-sm font-medium rounded-xl text-white bg-white/10 hover:bg-white/20 border border-white/10 transition-all duration-200"
          >
            {isInstalled ? 'Add Instance' : 'Install'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}