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
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 100 } }
};

const colorMap = {
  blue:   { bg: 'from-blue-500/20 to-blue-600/10', icon: 'text-blue-500', badge: 'bg-blue-500/20 text-blue-400' },
  green:  { bg: 'from-emerald-500/20 to-emerald-600/10', icon: 'text-emerald-500', badge: 'bg-emerald-500/20 text-emerald-400' },
  purple: { bg: 'from-purple-500/20 to-purple-600/10', icon: 'text-purple-500', badge: 'bg-purple-500/20 text-purple-400' },
  orange: { bg: 'from-orange-500/20 to-orange-600/10', icon: 'text-orange-500', badge: 'bg-orange-500/20 text-orange-400' },
};

export default function StatsBar({ total, running, confidence, lift }) {
  const values = { total, running, confidence: `${confidence}%`, lift: `+${lift}%` };

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10"
    >
      {statsConfig.map((stat, idx) => {
        const colors = colorMap[stat.color];
        return (
          <motion.div
            key={stat.key}
            variants={item}
            whileHover={{ y: -4, scale: 1.02 }}
            className="relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] p-6 backdrop-blur-sm"
          >
            {/* Gradient background glow */}
            <div className={`absolute -top-10 -right-10 w-24 h-24 bg-gradient-to-br ${colors.bg} rounded-full blur-2xl opacity-40`} />
            
            <div className="relative flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${colors.bg} flex items-center justify-center`}>
                <stat.icon className={`w-6 h-6 ${colors.icon}`} />
              </div>
              {stat.badge && (
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${colors.badge}`}>
                  {stat.badge}
                </span>
              )}
            </div>
            <motion.div
              className="relative text-3xl font-bold text-[var(--color-foreground)] mb-1"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.15 }}
            >
              {values[stat.key]}
            </motion.div>
            <div className="text-sm text-[var(--color-muted-foreground)]">{stat.label}</div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}