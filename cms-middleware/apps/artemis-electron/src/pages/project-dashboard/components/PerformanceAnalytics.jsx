import { motion } from 'framer-motion';

const barHeights = [45, 62, 58, 71, 65, 78, 82, 75, 68, 72, 80, 85, 92, 87, 95, 88, 91, 86, 93, 97];

export default function PerformanceAnalytics({ metrics }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--color-card)]/80 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-6 shadow-xl"
    >
      <h2 className="text-xl font-bold text-[var(--color-foreground)] mb-6">Performance Analytics</h2>
      <div className="h-64 bg-gradient-to-b from-blue-500/10 to-transparent rounded-xl border border-[var(--color-border)] p-6 flex items-end justify-around gap-1">
        {barHeights.map((height, i) => (
          <motion.div
            key={i}
            initial={{ height: 0 }}
            animate={{ height: `${height}%` }}
            transition={{ delay: i * 0.02, duration: 0.5 }}
            className="flex-1 bg-gradient-to-t from-blue-600 to-purple-600 rounded-t-lg"
          />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-4 mt-6">
        <div className="text-center">
          <div className="text-2xl font-bold text-[var(--color-foreground)]">{metrics.successRate?.toFixed(1)}%</div>
          <div className="text-xs text-[var(--color-muted-foreground)]">Success Rate</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[var(--color-foreground)]">{(metrics.latency / 1000).toFixed(2)}s</div>
          <div className="text-xs text-[var(--color-muted-foreground)]">Avg Load Time</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[var(--color-foreground)]">{(metrics.activeUsers / 1000).toFixed(1)}K</div>
          <div className="text-xs text-[var(--color-muted-foreground)]">Active Users</div>
        </div>
        <div className="text-center">
          <div className="text-2xl font-bold text-[var(--color-foreground)]">{metrics.errors}</div>
          <div className="text-xs text-[var(--color-muted-foreground)]">API Errors</div>
        </div>
      </div>
    </motion.div>
  );
}