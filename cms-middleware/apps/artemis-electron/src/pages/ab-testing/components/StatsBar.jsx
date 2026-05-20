import React from 'react';
import { motion } from 'framer-motion';
import { Target, Activity, BarChart3, TrendingUp } from 'lucide-react';

const statsConfig = [
  { key: 'total', icon: Target, color: 'blue', label: 'Total Experiments' },
  { key: 'running', icon: Activity, color: 'green', label: 'Active Tests', badge: 'LIVE' },
  { key: 'confidence', icon: BarChart3, color: 'purple', label: 'Avg Confidence' },
  { key: 'lift', icon: TrendingUp, color: 'orange', label: 'Conversion Rate' },
];

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const item = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 120, damping: 18 } }
};

const colorMap = {
  blue:   { bg: 'bg-blue-500/15', text: 'text-blue-400', glow: 'shadow-[0_0_15px_rgba(59,130,246,0.3)]', badgeBg: 'bg-blue-500/20', badgeText: 'text-blue-300' },
  green:  { bg: 'bg-emerald-500/15', text: 'text-emerald-400', glow: 'shadow-[0_0_15px_rgba(16,185,129,0.3)]', badgeBg: 'bg-emerald-500/20', badgeText: 'text-emerald-300' },
  purple: { bg: 'bg-purple-500/15', text: 'text-purple-400', glow: 'shadow-[0_0_15px_rgba(168,85,247,0.3)]', badgeBg: 'bg-purple-500/20', badgeText: 'text-purple-300' },
  orange: { bg: 'bg-orange-500/15', text: 'text-orange-400', glow: 'shadow-[0_0_15px_rgba(249,115,22,0.3)]', badgeBg: 'bg-orange-500/20', badgeText: 'text-orange-300' },
};

export default function StatsBar({ total, running, confidence, lift }) {
  const values = { total, running, confidence: `${confidence}%`, lift: `+${lift}%` };

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
    >
      {statsConfig.map((stat, idx) => {
        const colors = colorMap[stat.color];
        const Icon = stat.icon;
        return (
          <motion.div
            key={stat.key}
            variants={item}
            whileHover={{ y: -2, scale: 1.02 }}
            className="relative flex items-center gap-4 rounded-2xl border border-purple-500/20 bg-white/[0.02] backdrop-blur-2xl px-5 py-4 hover:bg-white/[0.04] transition-all group overflow-hidden"
          >
            {/* Card top highlight */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

            {/* Icon with glow */}
            <div className={`inline-flex p-2.5 rounded-xl ${colors.bg} ${colors.glow}`}>
              <Icon className={`w-5 h-5 ${colors.text}`} />
            </div>

            {/* Value and label */}
            <div className="flex-1 min-w-0">
              <div className="text-2xl font-bold text-white tabular-nums">
                {values[stat.key]}
              </div>
              <p className="text-xs text-white/50 font-medium truncate">{stat.label}</p>
            </div>

            {/* LIVE badge or dot */}
            {stat.badge ? (
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${colors.badgeBg} ${colors.badgeText}`}>
                {stat.badge}
              </span>
            ) : (
              <div className={`w-1.5 h-1.5 rounded-full bg-purple-400/60 group-hover:opacity-100 transition-opacity`} />
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}