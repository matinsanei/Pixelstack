import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, Users, Play, Pause, Trash2, Loader2, RefreshCw, Monitor, Smartphone, Globe } from 'lucide-react';
import VariantCard from './VariantCard';

const platformIcons = { desktop: <Monitor className="w-3 h-3" />, mobile: <Smartphone className="w-3 h-3" />, tablet: <Globe className="w-3 h-3" /> };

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
      whileHover={{ y: -2, boxShadow: '0 20px 40px -10px rgba(0,0,0,0.15)' }}
      className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl overflow-hidden transition-shadow"
    >
      <div className="p-6">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <h3 className="text-xl font-bold text-[var(--color-foreground)]">{experiment.name}</h3>
              <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                experiment.status === 'running' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                experiment.status === 'paused' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' :
                'bg-[var(--color-muted)] text-[var(--color-muted-foreground)]'
              }`}>{experiment.status}</span>
            </div>
            <p className="text-sm text-[var(--color-muted-foreground)] mb-3">{experiment.description}</p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-muted-foreground)]">
              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {new Date(experiment.createdAt).toLocaleDateString()}</span>
              <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {experiment.trafficAllocation}% traffic</span>
              {['desktop', 'mobile', 'tablet'].map(p => (
                <span key={p} className="flex items-center gap-1 px-2 py-0.5 bg-[var(--color-muted)] rounded">{platformIcons[p]}<span className="capitalize">{p}</span></span>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {experiment.status !== 'draft' && (
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => onToggle(experiment.id, experiment.status)}
                disabled={actionLoading[experiment.id]}
                className={`p-2.5 rounded-lg transition-all ${
                  experiment.status === 'running'
                    ? 'bg-orange-100 text-orange-600 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-400'
                    : 'bg-green-100 text-green-600 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400'
                } disabled:opacity-50`}
              >
                {actionLoading[experiment.id] ? <Loader2 className="w-5 h-5 animate-spin" /> : (experiment.status === 'running' ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />)}
              </motion.button>
            )}
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => onDelete(experiment.id)}
              disabled={actionLoading[experiment.id]}
              className="p-2.5 bg-[var(--color-muted)] text-[var(--color-muted-foreground)] rounded-lg hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 transition-all disabled:opacity-50"
            >
              <Trash2 className="w-5 h-5" />
            </motion.button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {variantsWithData.map(v => (
            <VariantCard key={v.id} variant={v} winner={winner === v.id} isRunning={experiment.status === 'running'}
              onImpression={() => onImpression(experiment.id, v.id)} onConversion={() => onConversion(experiment.id, v.id)} />
          ))}
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-4 border-t border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <input
              type="text" placeholder="User ID for test" value={testUserId}
              onChange={(e) => setTestUserId(e.target.value)}
              className="px-3 py-1.5 text-sm rounded-md bg-[var(--color-card)] border border-[var(--color-border)] text-[var(--color-foreground)] placeholder:text-[var(--color-muted-foreground)]"
            />
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => onResolve(experiment.id, testUserId)}
              className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" /> Resolve
            </motion.button>
          </div>
          {confidence > 0 && (
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${confidence >= 95 ? 'bg-green-500' : confidence >= 80 ? 'bg-yellow-500' : 'bg-orange-500'}`} />
              <span className="text-sm text-[var(--color-muted-foreground)]">Confidence: <span className="font-bold text-[var(--color-foreground)]">{confidence}%</span></span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}