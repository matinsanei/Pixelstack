// src/components/InstanceCard.jsx
import React from 'react';
import { motion } from 'framer-motion';
import { Settings, Power, PowerOff, Trash2, Calendar } from 'lucide-react';

export default function InstanceCard({ instance, onToggle, onUninstall, onEditConfig }) {
  const isEnabled = instance.enabled;

  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] backdrop-blur-xl p-4 sm:p-5 shadow-lg hover:shadow-xl transition-shadow duration-300"
    >
      {/* Ambient glow on hover */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.04] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

      <div className="relative z-10 flex flex-col sm:flex-row justify-between items-start gap-4">
        {/* ستون اطلاعات */}
        <div className="flex-1 min-w-0 space-y-3">
          <div>
            <h3 className="text-lg font-bold text-white truncate">
              {instance.manifest?.displayName || instance.pluginId}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="text-xs text-white/50">v{instance.installedVersion}</span>
              <span className="text-white/20">•</span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                  isEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                }`}
              >
                {isEnabled ? 'Active' : 'Disabled'}
              </span>
              {instance.variant && (
                <>
                  <span className="text-white/20">•</span>
                  <span className="text-xs text-white/50">Variant {instance.variant}</span>
                </>
              )}
            </div>
          </div>

          {/* پیش‌نمایش کانفیگ */}
          <div>
            <p className="text-xs font-medium text-white/40 mb-1.5 uppercase tracking-wide">Config</p>
            <pre className="bg-black/20 border border-white/[0.06] rounded-xl p-3 text-xs font-mono text-white/70 overflow-auto max-h-24 whitespace-pre-wrap backdrop-blur-sm">
              {JSON.stringify(instance.config, null, 2)}
            </pre>
          </div>
        </div>

        {/* Actions - دکمه‌های عملیاتی */}
        <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-start">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={onEditConfig}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:bg-white/10 hover:text-white transition-colors text-sm font-medium"
            title="Edit configuration"
          >
            <Settings className="w-4 h-4" />
            Edit
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onToggle(instance.id, !isEnabled)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
              isEnabled
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20'
            }`}
            title={isEnabled ? 'Disable instance' : 'Enable instance'}
          >
            {isEnabled ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
            {isEnabled ? 'Disable' : 'Enable'}
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onUninstall(instance.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 transition-colors text-sm font-medium"
            title="Uninstall plugin"
          >
            <Trash2 className="w-4 h-4" />
            Uninstall
          </motion.button>
        </div>
      </div>

      {/* تاریخ نصب */}
      <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center gap-1.5">
        <Calendar className="w-3.5 h-3.5 text-white/30" />
        <p className="text-xs text-white/40">
          Installed {new Date(instance.installedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </p>
      </div>
    </motion.div>
  );
}