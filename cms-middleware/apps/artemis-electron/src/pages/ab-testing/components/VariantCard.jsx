import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Eye, MousePointerClick } from 'lucide-react';

export default function VariantCard({ variant, winner, isRunning, onImpression, onConversion }) {
  const [progress, setProgress] = useState(0);
  const rate = Math.min(variant.rate ?? 0, 100); // اطمینان از اینکه نرخ بین ۰ تا ۱۰۰ باشد

  useEffect(() => {
    // کمی تأخیر برای انیمیشن پر شدن نوار
    const timer = setTimeout(() => setProgress(rate), 150);
    return () => clearTimeout(timer);
  }, [rate]);

  // رنگ پویا بر اساس نرخ تبدیل: از قرمز (۰٪) تا سبز (۱۰۰٪)
  const barColor = `hsl(${rate}, 70%, 50%)`;

  return (
    <motion.div
      whileHover={{ y: -2 }}
      className={`relative border-2 rounded-xl p-5 transition-all ${
        winner ? 'border-green-500 bg-green-500/5 shadow-lg shadow-green-500/10' : 'border-[var(--color-border)] bg-[var(--color-muted)]'
      }`}
    >
      {winner && (
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="absolute -top-3 left-4 px-3 py-1 bg-green-500 text-white text-xs font-bold rounded-full flex items-center gap-1 shadow-lg"
        >
          <Zap className="w-3 h-3" /> WINNER
        </motion.div>
      )}

      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="text-xs text-[var(--color-muted-foreground)] font-medium mb-1">Variant {variant.id}</div>
          <div className="text-sm font-semibold text-[var(--color-foreground)]">{variant.name}</div>
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold ${winner ? 'text-green-400' : 'text-[var(--color-foreground)]'}`}>
            {rate.toFixed(2)}%
          </div>
          <div className="text-xs text-[var(--color-muted-foreground)]">Conversion</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-lg p-3">
          <div className="text-xs text-[var(--color-muted-foreground)] mb-1">Visitors</div>
          <div className="text-lg font-bold text-[var(--color-foreground)]">{variant.visitors.toLocaleString()}</div>
        </div>
        <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-lg p-3">
          <div className="text-xs text-[var(--color-muted-foreground)] mb-1">Conversions</div>
          <div className="text-lg font-bold text-[var(--color-foreground)]">{variant.conversions.toLocaleString()}</div>
        </div>
      </div>

      {/* نوار پیشرفت با رنگ کاملاً داینامیک و بدون مرز */}
      <div className="h-2.5 bg-[var(--color-muted)] rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: barColor }}
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>

      {isRunning && (
        <motion.div className="mt-4 flex gap-2 justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <button onClick={onImpression} className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 flex items-center gap-1 transition-colors">
            <Eye className="w-3 h-3" /> Impression
          </button>
          <button onClick={onConversion} className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-md hover:bg-green-200 flex items-center gap-1 transition-colors">
            <MousePointerClick className="w-3 h-3" /> Conversion
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}