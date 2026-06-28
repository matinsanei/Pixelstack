import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, Zap, Users, AlertTriangle, TrendingUp, Activity } from 'lucide-react';

const barValues = [45, 62, 58, 71, 65, 78, 82, 75, 68, 72, 80, 85, 92, 87, 95, 88, 91, 86, 93, 97];
const guideLines = [25, 50, 75, 100];

export default function PerformanceAnalytics({ metrics }) {
  const [hoveredBar, setHoveredBar] = useState(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="bg-[var(--color-card)]/80 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl"
    >
      <div className="flex items-center gap-2.5 mb-4 sm:mb-6">
        <motion.div
          initial={{ rotate: -10, scale: 0.8, opacity: 0 }}
          animate={{ rotate: 0, scale: 1, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4, type: 'spring', stiffness: 200 }}
        >
          <Activity className="w-5 h-5 text-indigo-400" strokeWidth={2.5} />
        </motion.div>
        <h2 className="text-xl font-bold text-[var(--color-foreground)]">Performance Analytics</h2>
      </div>

      {/* بخش نمودار - حذف overflow-hidden */}
      <div className="relative h-48 sm:h-64 rounded-xl border border-[var(--color-border)] bg-[var(--color-background)]/50 p-4 sm:p-6">
        {/* شِمِر لودینگ - محدود شده داخل همین container با overflow-hidden جدا */}
        <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none z-0">
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: '200%' }}
            transition={{ delay: 0.3, duration: 1.2, ease: 'easeInOut' }}
            className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent"
          />
        </div>

        {/* خطوط راهنما */}
        {guideLines.map((line, idx) => (
          <motion.div
            key={line}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            transition={{ delay: 0.4 + idx * 0.1, duration: 0.3 }}
            className="absolute left-6 right-6 border-t border-dashed border-[var(--color-border)]"
            style={{ bottom: `${line}%` }}
          />
        ))}

        {/* محور عمودی */}
        <motion.div
          initial={{ opacity: 0, x: -5 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4, duration: 0.4 }}
          className="absolute left-2 top-0 bottom-0 flex flex-col justify-between text-[10px] text-[var(--color-muted-foreground)] py-6"
        >
          {[...guideLines].reverse().map((line) => (
            <span key={line}>{line}%</span>
          ))}
        </motion.div>

        {/* بارها - z-10 برای نمایش زیر تولتیپ */}
        <div className="flex items-end justify-around h-full ml-5 gap-0.5 sm:gap-1 relative z-10">
          {barValues.map((value, i) => {
            const isHovered = hoveredBar === i;
            const isHighest = value === Math.max(...barValues);
            const isLowest = value === Math.min(...barValues);

            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.3 + i * 0.03,
                  duration: 0.5,
                  ease: [0.25, 0.46, 0.45, 0.94],
                }}
                className="relative flex flex-col items-center flex-1 h-full justify-end"
              >
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${value}%` }}
                  transition={{
                    delay: 0.3 + i * 0.03,
                    duration: 0.7,
                    ease: [0.34, 1.56, 0.64, 1],
                  }}
                  className={`w-full max-w-[24px] rounded-t-lg cursor-pointer relative transition-colors duration-150
                    ${isHovered
                      ? 'bg-indigo-400 shadow-lg shadow-indigo-500/30 scale-105'
                      : isHighest
                        ? 'bg-indigo-600'
                        : isLowest
                          ? 'bg-indigo-500/60'
                          : 'bg-indigo-500/80 hover:bg-indigo-500'
                    }`}
                  onMouseEnter={() => setHoveredBar(i)}
                  onMouseLeave={() => setHoveredBar(null)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="absolute -top-1 left-1/2 -translate-x-1/2 w-3/4 h-1 bg-white/40 rounded-full blur-[2px]"
                    />
                  )}
                </motion.div>

                {/* تولتیپ - حالا z-30 و پوزیشن fix شده نسبت به viewport نمیخواد،
                    فقط کافیه بالای همه باشه */}
                <AnimatePresence>
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.8 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.8 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="absolute -top-12 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-[var(--color-foreground)] text-[var(--color-background)] text-xs font-semibold rounded-lg shadow-xl whitespace-nowrap z-30 pointer-events-none"
                      style={{
                        filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.3))',
                      }}
                    >
                      <span className="relative z-10">{value}%</span>
                      {/* فلش پایین تولتیپ */}
                      <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[var(--color-foreground)] rotate-45" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>

        {/* لیبل محور افقی */}
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.4 }}
          className="absolute bottom-1 left-6 right-6 flex justify-between text-[9px] text-[var(--color-muted-foreground)]"
        >
          <span>Apr 15</span>
          <TrendingUp className="w-3 h-3" strokeWidth={3} />
          <span>May 11</span>
        </motion.div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mt-4 sm:mt-6">
        <MetricCard
          label="Success Rate"
          value={`${metrics.successRate?.toFixed(1)}%`}
          icon={CheckCircle}
          color="text-emerald-500"
          bgColor="bg-emerald-500/10"
          delay={0.5}
        />
        <MetricCard
          label="Avg Load Time"
          value={`${(metrics.latency / 1000).toFixed(2)}s`}
          icon={Zap}
          color="text-amber-500"
          bgColor="bg-amber-500/10"
          delay={0.6}
        />
        <MetricCard
          label="Active Users"
          value={`${(metrics.activeUsers / 1000).toFixed(1)}K`}
          icon={Users}
          color="text-blue-500"
          bgColor="bg-blue-500/10"
          delay={0.7}
        />
        <MetricCard
          label="API Errors"
          value={metrics.errors}
          icon={AlertTriangle}
          color="text-rose-500"
          bgColor="bg-rose-500/10"
          delay={0.8}
        />
      </div>
    </motion.div>
  );
}

function MetricCard({ label, value, icon: Icon, color, bgColor, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        delay,
        duration: 0.4,
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="bg-[var(--color-card)]/40 border border-white/[0.05] rounded-xl p-3 sm:p-4 flex flex-col gap-2 hover:bg-[var(--color-card)]/60 hover:border-white/[0.1] transition-all duration-200 cursor-default"
    >
      <div className="flex items-center gap-2 sm:gap-3">
        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${bgColor} flex items-center justify-center`}>
          <Icon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${color}`} strokeWidth={2.5} />
        </div>
        <div className="flex flex-col">
          <motion.span
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: delay + 0.1, duration: 0.3 }}
            className={`text-base sm:text-lg font-bold ${color} tabular-nums tracking-tight`}
          >
            {value}
          </motion.span>
          <span className="text-[11px] text-[var(--color-muted-foreground)] leading-tight">
            {label}
          </span>
        </div>
      </div>

      <motion.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ delay: delay + 0.2, duration: 0.5 }}
        className="h-0.5 rounded-full bg-[var(--color-border)] origin-left"
      >
        <div className={`h-full rounded-full ${bgColor.replace('/10', '/40')}`} style={{ width: '60%' }} />
      </motion.div>
    </motion.div>
  );
}