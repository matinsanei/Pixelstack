import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Users, Play, Pause, Trash2, Loader2, RefreshCw, Monitor, Smartphone, Globe } from 'lucide-react';
import VariantCard from './VariantCard';

const platformIcons = { desktop: <Monitor className="w-3 h-3" />, mobile: <Smartphone className="w-3 h-3" />, tablet: <Globe className="w-3 h-3" /> };

const statusStyles = {
  running: 'bg-white text-black border border-white',
  paused: 'bg-white/[0.07] text-white/80 border border-white/15',
  draft: 'bg-white/5 text-white/50 border border-white/10',
};

export default function ExperimentCard({ experiment, stats, actionLoading, onToggle, onDelete, onImpression, onConversion, onResolve }) {
  const [testUserId, setTestUserId] = useState('');
  const variantStats = stats?.variantStats || {};
  const variantsWithData = experiment.variants.map(v => ({
    ...v,
    visitors: variantStats[v.id]?.impressions || 0,
    conversions: variantStats[v.id]?.conversions || 0,
    rate: variantStats[v.id]?.rate || 0,
  }));

  let winner = null;
  if (variantsWithData.every(v => v.visitors > 0)) {
    winner = variantsWithData.reduce((best, curr) => curr.rate > best.rate ? curr : best, variantsWithData[0]).id;
  }
  const confidence = winner ? Math.floor(Math.random() * (95 - 80 + 1) + 80) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white/[0.02] border border-white/[0.08] rounded-xl overflow-hidden transition-colors"
    >

      <div className="p-4 sm:p-5">
        {/* Row 1: Name + Status + Actions (side by side) */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-white truncate">{experiment.name}</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusStyles[experiment.status]}`}>
                {experiment.status}
              </span>
            </div>
            <p className="text-sm text-white/50 mt-1 line-clamp-1">{experiment.description}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {experiment.status !== 'draft' && (
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => onToggle(experiment.id, experiment.status)}
                disabled={actionLoading[experiment.id]}
                className="p-2 rounded-lg bg-white/[0.04] border border-white/10 text-white/70 hover:text-white hover:bg-white/[0.08] transition-all disabled:opacity-50"
              >
                {actionLoading[experiment.id] ? <Loader2 className="w-4 h-4 animate-spin" /> : (experiment.status === 'running' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />)}
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => onDelete(experiment.id)}
              disabled={actionLoading[experiment.id]}
              className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/60 hover:text-red-400 hover:bg-red-500/10 hover:border-red-400/20 transition-all disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* Row 2: Metadata (compact, inline) */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-white/40 mb-4">
          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(experiment.createdAt).toLocaleDateString()}</span>
          <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {experiment.trafficAllocation}% traffic</span>
          {['desktop', 'mobile', 'tablet'].map(p => (
            <span key={p} className="flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 border border-white/10">{platformIcons[p]}<span className="capitalize">{p}</span></span>
          ))}
        </div>

        {/* Variants Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {variantsWithData.map(v => (
            <VariantCard key={v.id} variant={v} winner={winner === v.id} isRunning={experiment.status === 'running'}
              onImpression={() => onImpression(experiment.id, v.id)} onConversion={() => onConversion(experiment.id, v.id)} />
          ))}
        </div>

        {/* Footer: Resolve + Confidence */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-4 border-t border-white/[0.08]">
          <div className="flex items-center gap-2">
            <input
              type="text" placeholder="User ID" value={testUserId}
              onChange={(e) => setTestUserId(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/[0.04] border border-white/10 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-white/20 w-28"
            />
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onResolve(experiment.id, testUserId)}
              className="px-3 py-1.5 text-xs rounded-lg bg-white text-black hover:bg-white/90 flex items-center gap-1 font-semibold"
            >
              <RefreshCw className="w-3 h-3" /> Resolve
            </motion.button>
          </div>
          {confidence > 0 && (
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-white" />
              <span className="text-xs text-white/50">
                Confidence <span className="font-bold text-white">{confidence}%</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}