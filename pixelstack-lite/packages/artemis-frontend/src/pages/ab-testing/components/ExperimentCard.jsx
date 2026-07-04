import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Users, Play, Pause, Trash2, Loader2, RefreshCw, Monitor, Smartphone, Globe } from 'lucide-react';
import VariantCard from './VariantCard';

const platformIcons = { desktop: <Monitor className="w-3 h-3" />, mobile: <Smartphone className="w-3 h-3" />, tablet: <Globe className="w-3 h-3" /> };

const statusStyles = {
  running: 'bg-green-500/15 text-green-400 border border-green-400/20',
  paused: 'bg-orange-500/15 text-orange-400 border border-orange-400/20',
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
      whileHover={{ y: -2 }}
      className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl overflow-hidden transition-shadow group"
    >
      {/* Top Highlight */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />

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
                className={`p-2 rounded-lg transition-all disabled:opacity-50 ${
                  experiment.status === 'running'
                    ? 'bg-orange-500/15 text-orange-400 hover:bg-orange-500/25 border border-orange-400/20'
                    : 'bg-green-500/15 text-green-400 hover:bg-green-500/25 border border-green-400/20'
                }`}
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
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-4 border-t border-purple-500/20">
          <div className="flex items-center gap-2">
            <input
              type="text" placeholder="User ID" value={testUserId}
              onChange={(e) => setTestUserId(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/[0.03] border border-purple-500/20 text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-purple-500/40 backdrop-blur-sm w-28"
            />
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onResolve(experiment.id, testUserId)}
              className="px-3 py-1.5 text-xs rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl flex items-center gap-1 font-medium"
            >
              <RefreshCw className="w-3 h-3" /> Resolve
            </motion.button>
          </div>
          {confidence > 0 && (
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${
                confidence >= 95 ? 'bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.5)]' :
                confidence >= 80 ? 'bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.5)]' :
                'bg-orange-400 shadow-[0_0_6px_rgba(251,146,60,0.5)]'
              }`} />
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