import { motion } from 'framer-motion';

export default function StatusBanner() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gradient-to-br from-emerald-600 to-green-700 rounded-2xl p-4 sm:p-6 text-white shadow-xl"
    >
      <div className="flex items-center gap-3 mb-3 sm:mb-4">
        <div className="w-3 h-3 bg-white rounded-full animate-pulse" />
        <span className="text-xs sm:text-sm font-bold uppercase tracking-wide">All Systems Operational</span>
      </div>
      <div className="text-2xl sm:text-3xl font-bold mb-2">100%</div>
      <div className="text-sm opacity-90">Everything is running smoothly</div>
    </motion.div>
  );
}