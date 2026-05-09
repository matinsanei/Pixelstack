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
import { Package, Plus, Loader2, AlertCircle, Box, Sparkles } from 'lucide-react';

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
    <div className="min-h-screen bg-[var(--color-background)] relative overflow-hidden">
      {/* Ambient Background Orbs – هماهنگ با PluginDashboard */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/10 to-blue-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-indigo-500/10 to-emerald-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 w-full max-w-5xl mx-auto p-6 sm:p-8">
        {/* ========== Header ========== */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-10"
        >
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-xl shadow-purple-500/25"
            >
              <Box className="w-6 h-6 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                Component Vault
              </h1>
              <div className="flex items-center gap-2 mt-1.5">
                <p className="text-sm text-white/50">
                  {instances.length} active instances
                </p>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-xs font-mono text-white/60">
                  {CURRENT_PROJECT_ID}
                </span>
              </div>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => setShowInstallModal(true)}
            className="inline-flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg shadow-purple-500/20 hover:shadow-xl transition-shadow font-bold text-sm"
          >
            <Plus className="w-4 h-4" />
            Add Instance
          </motion.button>
        </motion.div>

        {/* ========== Content ========== */}
        <AnimatePresence mode="wait">
          {loading ? (
            // Skeleton Loading – مشابه PluginDashboard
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
                    <div className="w-8 h-8 rounded-lg bg-white/[0.06]" />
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
              className="flex flex-col items-center justify-center py-20 gap-4 border-2 border-dashed border-white/[0.08] rounded-2xl bg-white/[0.02] backdrop-blur-sm"
            >
              <div className="w-16 h-16 rounded-full bg-white/[0.04] flex items-center justify-center">
                <Package className="w-8 h-8 text-white/40" />
              </div>
              <h3 className="text-lg font-semibold text-white/70">No instances yet</h3>
              <p className="text-sm text-white/40 max-w-xs text-center">
                You haven't added any plugin instances to this project.
              </p>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowInstallModal(true)}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg text-sm font-medium"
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

        {/* ========== Config Editor Modal (خودش تم Enterprise داره) ========== */}
        {editingInstance && (
          <ConfigEditor
            instance={editingInstance}
            onSave={(newConfig) => handleConfigSave(editingInstance.id, newConfig)}
            onClose={() => setEditingInstance(null)}
          />
        )}

        {/* ========== Install Modal ========== */}
        <AnimatePresence>
          {showInstallModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.95, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 10 }}
                transition={{ type: 'spring', damping: 20, stiffness: 200 }}
                className="w-full max-w-lg bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl shadow-2xl overflow-hidden"
              >
                <div className="px-6 py-4 border-b border-[var(--color-border)] bg-[var(--color-muted)]">
                  <h2 className="text-xl font-bold text-[var(--color-foreground)]">Install Plugin Instance</h2>
                  <p className="text-sm text-[var(--color-muted-foreground)] mt-1 flex items-center gap-2">
                    Project
                    <span className="font-mono bg-[var(--color-card)] px-1.5 py-0.5 rounded text-xs">{CURRENT_PROJECT_ID}</span>
                  </p>
                </div>
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-foreground)] mb-1">Plugin ID</label>
                    <input
                      type="text"
                      placeholder="e.g. auth-plugin"
                      value={installPluginId}
                      onChange={(e) => setInstallPluginId(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-sm text-[var(--color-foreground)] focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-[var(--color-muted-foreground)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-foreground)] mb-1">Variant (optional)</label>
                    <input
                      type="text"
                      placeholder="A / B"
                      value={installVariant}
                      onChange={(e) => setInstallVariant(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-sm text-[var(--color-foreground)] focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all placeholder:text-[var(--color-muted-foreground)]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--color-foreground)] mb-1">Configuration (JSON)</label>
                    <textarea
                      rows={5}
                      value={installConfig}
                      onChange={(e) => setInstallConfig(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-background)] px-3 py-2 text-sm font-mono text-[var(--color-foreground)] focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all resize-none placeholder:text-[var(--color-muted-foreground)]"
                    />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      onClick={handleModalClose}
                      className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-[var(--color-foreground)] hover:bg-[var(--color-muted)] transition-colors text-sm"
                    >
                      Cancel
                    </button>
                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={handleInstall}
                      className="px-5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg hover:shadow-xl transition-shadow text-sm font-medium"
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