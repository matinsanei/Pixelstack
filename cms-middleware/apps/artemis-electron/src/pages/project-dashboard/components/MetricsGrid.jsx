// src/pages/project-dashboard/components/MetricsGrid.jsx
import { motion } from 'framer-motion';
import { Activity, CheckCircle2, Cpu, HardDrive, Zap } from 'lucide-react';

function MetricCard({ icon: Icon, value, unit, sub, gradient, progress, colorClass, delay = 0 }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 100 }}
      className="bg-[var(--color-card)]/80 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl hover:shadow-2xl transition-shadow"
    >
      <div className="flex items-center justify-between mb-3">
        <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center ${colorClass?.bg || 'bg-blue-500/15'}`}>
          <Icon className={`w-5 h-5 sm:w-6 sm:h-6 ${colorClass?.icon || 'text-blue-400'}`} />
        </div>
        <span className="text-xs font-bold text-[var(--color-muted-foreground)] uppercase">{unit}</span>
      </div>
      <div className="text-2xl sm:text-3xl font-bold text-[var(--color-foreground)] mb-1">
        {value}
        {unit === 'OPTIMAL' && '%'}
        {unit === 'SPEED' && 'ms'}
      </div>
      {sub && <div className="text-sm text-[var(--color-muted-foreground)]">{sub}</div>}
      {typeof progress === 'number' && (
        <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden mt-3">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
            className={`h-full rounded-full bg-gradient-to-r ${gradient}`}
          />
        </div>
      )}
    </motion.div>
  );
}

export default function MetricsGrid({ metrics }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
      {/* کارت بزرگ درخواست‌ها – ۲ ستون */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="lg:col-span-2 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-4 sm:p-6 text-white shadow-xl relative overflow-hidden"
      >
        <div className="relative z-10">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="text-xs sm:text-sm font-medium opacity-90 mb-2">Total Requests (24h)</div>
              <div className="text-3xl sm:text-4xl font-bold tracking-tight">
                {metrics.requests ? (metrics.requests / 1000000).toFixed(2) + 'M' : '0M'}
              </div>
              <div className="text-xs opacity-75 mt-2 flex items-center gap-1">
                +18.3% from yesterday
              </div>
            </div>
            <Activity className="w-10 h-10 opacity-80" />
          </div>
          <div className="h-12 sm:h-16 flex items-end gap-1 mt-4">
            {[65, 72, 58, 82, 71, 88, 76, 95, 84, 91, 87, 100].map((h, i) => (
              <motion.div
                key={i}
                initial={{ height: 0 }}
                animate={{ height: `${h}%` }}
                transition={{ delay: i * 0.02 }}
                className="flex-1 bg-white/30 rounded-t"
              />
            ))}
          </div>
        </div>
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-10 -mt-10" />
      </motion.div>

      {/* ۴ کارت دیگر هر کدام ۱ ستون */}
      <MetricCard
        icon={CheckCircle2}
        value={metrics.uptime}
        unit="OPTIMAL"
        sub="System Uptime"
        colorClass={{ bg: 'bg-green-500/15', icon: 'text-green-400' }}
        delay={0.1}
      />
      <MetricCard
        icon={Cpu}
        value={metrics.cpu}
        unit="CPU"
        progress={metrics.cpu}
        gradient="from-purple-500 to-blue-500"
        colorClass={{ bg: 'bg-purple-500/15', icon: 'text-purple-400' }}
        delay={0.2}
      />
      <MetricCard
        icon={HardDrive}
        value={metrics.memory}
        unit="MEM"
        progress={metrics.memory}
        gradient="from-orange-500 to-red-500"
        colorClass={{ bg: 'bg-orange-500/15', icon: 'text-orange-400' }}
        delay={0.3}
      />
      <MetricCard
        icon={Zap}
        value={metrics.latency}
        unit="SPEED"
        sub="Avg Latency"
        colorClass={{ bg: 'bg-blue-500/15', icon: 'text-blue-400' }}
        delay={0.4}
      />
    </div>
  );
}