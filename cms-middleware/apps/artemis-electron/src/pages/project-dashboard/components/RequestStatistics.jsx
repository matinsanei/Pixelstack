import { motion } from 'framer-motion';
import { Activity } from 'lucide-react';

export default function RequestStatistics({ metrics }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--color-card)]/80 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl"
    >
      <h2 className="text-base sm:text-lg font-bold text-[var(--color-foreground)] mb-3 sm:mb-4">Request Statistics</h2>
      <div className="space-y-4">
        <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-500/10 to-blue-600/5 rounded-lg border border-blue-500/20">
          <div>
            <div className="text-xs text-[var(--color-muted-foreground)] mb-1">Total Requests</div>
            <div className="text-2xl font-bold text-[var(--color-foreground)]">{(metrics.requests / 1000).toFixed(1)}K</div>
          </div>
          <Activity className="w-8 h-8 text-blue-400" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-green-500/10 rounded-lg border border-green-500/20">
            <div className="text-xs text-[var(--color-muted-foreground)] mb-1">Success</div>
            <div className="text-lg font-bold text-green-400">{metrics.successRate?.toFixed(1)}%</div>
          </div>
          <div className="p-3 bg-red-500/10 rounded-lg border border-red-500/20">
            <div className="text-xs text-[var(--color-muted-foreground)] mb-1">Errors</div>
            <div className="text-lg font-bold text-red-400">{metrics.errors}</div>
          </div>
        </div>
        <div className="p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
          <div className="text-xs text-[var(--color-muted-foreground)] mb-1">Requests/Minute</div>
          <div className="text-lg font-bold text-purple-400">{metrics.requestsPerMinute}</div>
        </div>
      </div>
    </motion.div>
  );
}