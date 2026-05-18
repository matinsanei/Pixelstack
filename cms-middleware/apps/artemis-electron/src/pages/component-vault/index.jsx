import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  fetchInstances,
  uninstallInstance,
  toggleInstance,
  updateInstanceConfig,
  installPlugin,
} from '../../services/pluginApi';
import InstanceCard from '../../components/InstanceCard';
import ConfigEditor from '../../components/ConfigEditor';
import { Package, Plus, Loader2, AlertCircle, Box, Sparkles, Zap } from 'lucide-react';

const CURRENT_PROJECT_ID = localStorage.getItem('currentProjectId') || 'default-project';

// انیمیشن‌های stagger
const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100, damping: 15 } }
};

const spring = { type: 'spring', stiffness: 100, damping: 20 };

export default function ComponentVault() {
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingInstance, setEditingInstance] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installPluginId, setInstallPluginId] = useState('');
  const [installVariant, setInstallVariant] = useState('');
  const [installConfig, setInstallConfig] = useState('{}');

  // بارگذاری نمونه‌ها
  async function loadInstances() {
    setLoading(true);
    try {
      const data = await fetchInstances(CURRENT_PROJECT_ID, null, true);
      setInstances(data);
    } catch (err) {
      console.error(err);
      alert('Failed to load instances');
    } finally {
      setLoading(false);
    }
  }

  // خواندن پارامتر از URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pluginId = params.get('pluginId');
    if (pluginId) {
      setInstallPluginId(pluginId);
      setShowInstallModal(true);
    }
    loadInstances();
  }, []);

  // --- Handlers ---
  const handleToggle = async (instanceId, enabled) => {
    try {
      await toggleInstance(instanceId, enabled);
      await loadInstances();
    } catch (err) { alert(err.message); }
  };

  const handleUninstall = async (instanceId) => {
    if (!confirm('Are you sure you want to uninstall this plugin?')) return;
    try {
      await uninstallInstance(instanceId);
      await loadInstances();
    } catch (err) { alert(err.message); }
  };

  const handleConfigSave = async (instanceId, newConfig) => {
    try {
      await updateInstanceConfig(instanceId, newConfig);
      await loadInstances();
      setEditingInstance(null);
    } catch (err) { alert(err.message); }
  };

  const handleInstall = async () => {
    try {
      const config = JSON.parse(installConfig);
      await installPlugin(installPluginId, CURRENT_PROJECT_ID, config, installVariant || undefined);
      await loadInstances();
      setShowInstallModal(false);
      resetInstallForm();
    } catch (err) { alert(err.message); }
  };

  const resetInstallForm = () => {
    setInstallPluginId('');
    setInstallVariant('');
    setInstallConfig('{}');
  };

  const handleModalClose = () => {
    setShowInstallModal(false);
    resetInstallForm();
    // حذف پارامتر از URL
    const url = new URL(window.location.href);
    url.searchParams.delete('pluginId');
    window.history.replaceState({}, '', url.toString());
  };

  return (
    <div className="min-h-screen bg-[#050505] relative overflow-hidden">
      {/* ========================================== */}
      {/* Ambient Background Orbs – Enterprise Grade */}
      {/* ========================================== */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />
      
      {/* Secondary subtle orb for depth */}
      <div className="absolute top-1/2 left-1/2 w-[500px] h-[500px] bg-gradient-to-r from-emerald-500/5 to-indigo-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />

      {/* Circuit Pattern Overlay */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.03] pointer-events-none" viewBox="0 0 1200 800" fill="none">
        <path d="M0 400 Q300 200, 600 400 T1200 200" stroke="#a855f7" strokeWidth="1" />
        <path d="M0 500 Q300 350, 600 500 T1200 350" stroke="#3b82f6" strokeWidth="0.5" />
        <circle cx="1000" cy="150" r="30" stroke="#a855f7" strokeWidth="0.5" />
        <circle cx="200" cy="650" r="25" stroke="#3b82f6" strokeWidth="0.5" />
        <circle cx="1100" cy="700" r="40" stroke="#a855f7" strokeWidth="0.5" />
      </svg>

      <div className="relative z-10 w-full max-w-5xl mx-auto p-6 sm:p-8">
        {/* ========== Header – Glassmorphism ========== */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-10"
        >
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-14 h-14 bg-white/[0.03] backdrop-blur-xl border border-purple-500/30 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.2)]"
            >
              <Box className="w-7 h-7 text-purple-400" />
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                Component Vault
                <Sparkles className="w-5 h-5 text-purple-400" />
              </h1>
              <div className="flex items-center gap-2 mt-1.5">
                <p className="text-sm text-white/50">
                  {instances.length} active instances
                </p>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/5 border border-purple-500/20 text-xs font-mono text-white/60">
                  {CURRENT_PROJECT_ID}
                </span>
              </div>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setShowInstallModal(true)}
            className="inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 transition-all font-bold text-sm"
          >
            <Plus className="w-4 h-4" />
            Add Instance
          </motion.button>
        </motion.div>

        {/* ========== Content – Glass Card Container ========== */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, ...spring }}
          className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-3xl p-6 min-h-[400px] relative overflow-hidden"
        >
          {/* Card Top Highlight */}
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
          
          <AnimatePresence mode="wait">
            {loading ? (
              // Skeleton Loading
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-1 gap-4"
              >
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-white/[0.03] border border-white/[0.06] rounded-2xl h-44 animate-pulse p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/[0.06]" />
                      <div className="flex-1">
                        <div className="h-4 bg-white/[0.06] rounded w-1/3 mb-2" />
                        <div className="h-3 bg-white/[0.04] rounded w-1/2" />
                      </div>
                      <div className="flex gap-2">
                        <div className="w-16 h-8 rounded-lg bg-white/[0.06]" />
                        <div className="w-16 h-8 rounded-lg bg-white/[0.06]" />
                      </div>
                    </div>
                    <div className="h-10 bg-white/[0.04] rounded mt-2" />
                  </div>
                ))}
              </motion.div>
            ) : instances.length === 0 ? (
              // Empty State
              <motion.div
                key="empty"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-20 gap-4"
              >
                <div className="w-20 h-20 rounded-full bg-white/[0.03] border border-purple-500/20 flex items-center justify-center shadow-[0_0_30px_rgba(168,85,247,0.15)]">
                  <Package className="w-10 h-10 text-purple-400/60" />
                </div>
                <h3 className="text-lg font-semibold text-white/80">No instances yet</h3>
                <p className="text-sm text-white/40 max-w-xs text-center">
                  You haven't added any plugin instances to this project.
                </p>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowInstallModal(true)}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl shadow-lg shadow-purple-500/20 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Add First Instance
                </motion.button>
              </motion.div>
            ) : (
              // Instance List
              <motion.div
                key="list"
                variants={containerVariants}
                initial="hidden"
                animate="show"
                exit="hidden"
                className="space-y-4"
              >
                {instances.map((instance) => (
                  <motion.div key={instance.id} variants={itemVariants}>
                    <InstanceCard
                      instance={instance}
                      onToggle={handleToggle}
                      onUninstall={handleUninstall}
                      onEditConfig={() => setEditingInstance(instance)}
                    />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* ========== Config Editor Modal ========== */}
        {editingInstance && (
          <ConfigEditor
            instance={editingInstance}
            onSave={(newConfig) => handleConfigSave(editingInstance.id, newConfig)}
            onClose={() => setEditingInstance(null)}
          />
        )}

        {/* ========== Install Modal – Enterprise Glass ========== */}
        <AnimatePresence>
          {showInstallModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                transition={{ type: 'spring', damping: 20, stiffness: 200 }}
                className="w-full max-w-lg bg-[#0a0a0a] border border-purple-500/30 rounded-2xl shadow-2xl shadow-purple-500/10 overflow-hidden backdrop-blur-xl"
              >
                {/* Modal Header */}
                <div className="relative px-6 py-4 border-b border-purple-500/20 bg-white/[0.02]">
                  {/* Header Highlight */}
                  <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
                  <h2 className="text-xl font-bold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-purple-400" />
                    Install Plugin Instance
                  </h2>
                  <p className="text-sm text-white/50 mt-1 flex items-center gap-2">
                    Project
                    <span className="font-mono bg-white/5 border border-purple-500/20 px-2 py-0.5 rounded text-xs text-purple-300">
                      {CURRENT_PROJECT_ID}
                    </span>
                  </p>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-white/80 mb-1.5">Plugin ID</label>
                    <input
                      type="text"
                      placeholder="e.g. auth-plugin"
                      value={installPluginId}
                      onChange={(e) => setInstallPluginId(e.target.value)}
                      className="w-full rounded-xl border border-purple-500/20 bg-white/[0.03] backdrop-blur-sm px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 transition-all placeholder:text-white/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/80 mb-1.5">Variant (optional)</label>
                    <input
                      type="text"
                      placeholder="A / B"
                      value={installVariant}
                      onChange={(e) => setInstallVariant(e.target.value)}
                      className="w-full rounded-xl border border-purple-500/20 bg-white/[0.03] backdrop-blur-sm px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 transition-all placeholder:text-white/20"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/80 mb-1.5">Configuration (JSON)</label>
                    <textarea
                      rows={5}
                      value={installConfig}
                      onChange={(e) => setInstallConfig(e.target.value)}
                      className="w-full rounded-xl border border-purple-500/20 bg-white/[0.03] backdrop-blur-sm px-4 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 transition-all resize-none placeholder:text-white/20"
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={handleModalClose}
                      className="px-5 py-2.5 rounded-xl border border-purple-500/20 text-white/70 hover:text-white hover:bg-white/[0.04] transition-all text-sm backdrop-blur-sm"
                    >
                      Cancel
                    </button>
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleInstall}
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 transition-all text-sm font-bold"
                    >
                      Install
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}