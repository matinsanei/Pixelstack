import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Eye, MousePointerClick } from 'lucide-react';

export default function VariantCard({ variant, winner, isRunning, onImpression, onConversion }) {
  const [progress, setProgress] = useState(0);
  const rate = Math.min(variant.rate ?? 0, 100);

  useEffect(() => {
    const timer = setTimeout(() => setProgress(rate), 150);
    return () => clearTimeout(timer);
  }, [rate]);

  const barColor = `hsl(${rate}, 70%, 50%)`;

  return (
    <motion.div
      className={`relative border rounded-xl p-4 sm:p-5 transition-all ${
        winner
          ? 'border-white bg-white/[0.04]'
          : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.03]'
      }`}
    >
      {/* Winner Badge */}
      {winner && (
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="absolute -top-3 left-4 px-3 py-1 bg-white text-black text-[10px] font-bold rounded-full flex items-center gap-1"
        >
          <Zap className="w-3 h-3" /> WINNER
        </motion.div>
      )}

      {/* Header: Variant name + rate */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="text-[10px] text-white/40 font-medium uppercase tracking-wide mb-1">Variant {variant.id}</div>
          <div className="text-sm font-semibold text-white">{variant.name}</div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold text-white tracking-tight">
            {rate.toFixed(2)}%
          </div>
          <div className="text-[10px] text-white/40">Conversion</div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
          <div className="text-[10px] text-white/40 mb-1">Visitors</div>
          <div className="text-lg font-bold text-white">{variant.visitors.toLocaleString()}</div>
        </div>
        <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-3">
          <div className="text-[10px] text-white/40 mb-1">Conversions</div>
          <div className="text-lg font-bold text-white">{variant.conversions.toLocaleString()}</div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-white"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>

      {/* Action Buttons */}
      {isRunning && (
        <motion.div
          className="mt-4 flex gap-2 justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={onImpression}
            className="text-xs px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-400/20 text-blue-300 hover:bg-blue-500/20 transition-colors flex items-center gap-1"
          >
            <Eye className="w-3 h-3" /> Impression
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={onConversion}
            className="text-xs px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-400/20 text-green-300 hover:bg-green-500/20 transition-colors flex items-center gap-1"
          >
            <MousePointerClick className="w-3 h-3" /> Conversion
          </motion.button>
        </motion.div>
      )}
    </motion.div>
  );
}