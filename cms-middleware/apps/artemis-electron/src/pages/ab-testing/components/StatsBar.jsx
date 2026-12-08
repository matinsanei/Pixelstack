import React from 'react';
import { motion } from 'framer-motion';
import { Target, Activity, BarChart3, TrendingUp } from 'lucide-react';

const statsConfig = [
  { key: 'total', icon: Target, label: 'Total Experiments' },
  { key: 'running', icon: Activity, label: 'Active Tests', badge: 'LIVE' },
  { key: 'confidence', icon: BarChart3, label: 'Avg Confidence' },
  { key: 'lift', icon: TrendingUp, label: 'Conversion Rate' },
];

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 120, damping: 18 } }
};

export default function StatsBar({ total, running, confidence, lift }) {
  const values = { total, running, confidence: `${confidence}%`, lift: `+${lift}%` };

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6 sm:mb-8"
    >
      {statsConfig.map((stat) => {
        const Icon = stat.icon;
        return (
          <motion.div
            key={stat.key}
            variants={item}
            className="relative flex items-center gap-3 sm:gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-3 sm:px-5 sm:py-4 hover:bg-white/[0.04] transition-all overflow-hidden min-w-0"
          >
            {/* Icon */}
            <div className="inline-flex p-2 rounded-lg bg-white/[0.05] border border-white/10 shrink-0">
              <Icon className="w-4 h-4 text-white/80" />
            </div>

            {/* Value and label */}
            <div className="flex-1 min-w-0">
              <div className="text-lg sm:text-2xl font-bold text-white tabular-nums tracking-tight truncate">
                {values[stat.key]}
              </div>
              <p className="text-[11px] sm:text-xs text-white/50 font-medium truncate">{stat.label}</p>
            </div>

            {/* LIVE badge or dot */}
            {stat.badge ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white text-black">
                {stat.badge}
              </span>
            ) : (
              <div className="w-1.5 h-1.5 rounded-full bg-white/30" />
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}