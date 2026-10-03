import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  fetchInstances,
  uninstallInstance,
  toggleInstance,
  updateInstanceConfig,
  installPlugin,
} from '../shared/pluginApi';
import InstanceCard from '../components/InstanceCard';
import ConfigEditor from '../components/ConfigEditor';
import { Package, Plus, Box, Zap } from 'lucide-react';

const getCurrentProjectId = () => { try { return (typeof localStorage !== 'undefined' && localStorage.getItem('currentProjectId')) || 'default-project'; } catch { return 'default-project'; } };
const CURRENT_PROJECT_ID = getCurrentProjectId();

export default function ComponentVault() {
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingInstance, setEditingInstance] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installPluginId, setInstallPluginId] = useState('');
  const [installVariant, setInstallVariant] = useState('');
  const [installConfig, setInstallConfig] = useState('{}');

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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pluginId = params.get('pluginId');
    if (pluginId) {
      setInstallPluginId(pluginId);
      setShowInstallModal(true);
    }
    loadInstances();
  }, []);

  const handleToggle = async (instanceId, enabled) => {
    try { await toggleInstance(instanceId, enabled); await loadInstances(); }
    catch (err) { alert(err.message); }
  };

  const handleUninstall = async (instanceId) => {
    if (!confirm('Are you sure you want to uninstall this plugin?')) return;
    try { await uninstallInstance(instanceId); await loadInstances(); }
    catch (err) { alert(err.message); }
  };

  const handleConfigSave = async (instanceId, newConfig) => {
    try { await updateInstanceConfig(instanceId, newConfig); await loadInstances(); setEditingInstance(null); }
    catch (err) { alert(err.message); }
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

  const resetInstallForm = () => { setInstallPluginId(''); setInstallVariant(''); setInstallConfig('{}'); };

  const handleModalClose = () => {
    setShowInstallModal(false);
    resetInstallForm();
    const url = new URL(window.location.href);
    url.searchParams.delete('pluginId');
    window.history.replaceState({}, '', url.toString());
  };

  return (
    <div className="w-full min-h-screen bg-[#050505]">
      <div className="relative z-10 w-full max-w-5xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/[0.04] border border-white/[0.08] rounded-lg flex items-center justify-center">
              <Box className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">Component Vault</h1>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-sm text-white/40">{instances.length} active instances</p>
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-white/50">
                  {CURRENT_PROJECT_ID}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={() => setShowInstallModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors font-medium text-sm"
          >
            <Plus className="w-4 h-4" /> Add Instance
          </button>
        </div>

        {/* Content */}
        <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-4 sm:p-6 min-h-[300px]">
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="grid grid-cols-1 gap-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-white/[0.04] border border-white/[0.06] rounded-lg h-44 animate-pulse p-5 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md bg-white/[0.06]" />
                      <div className="flex-1">
                        <div className="h-4 bg-white/[0.06] rounded w-1/3 mb-2" />
                        <div className="h-3 bg-white/[0.04] rounded w-1/2" />
                      </div>
                      <div className="flex gap-2">
                        <div className="w-16 h-8 rounded bg-white/[0.06]" />
                        <div className="w-16 h-8 rounded bg-white/[0.06]" />
                      </div>
                    </div>
                    <div className="h-10 bg-white/[0.04] rounded mt-2" />
                  </div>
                ))}
              </motion.div>
            ) : instances.length === 0 ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex flex-col items-center justify-center py-20 gap-4">
                <div className="w-16 h-16 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center">
                  <Package className="w-8 h-8 text-white/15" />
                </div>
                <h3 className="text-lg font-medium text-white/60">No instances yet</h3>
                <p className="text-sm text-white/30 max-w-xs text-center">
                  You haven't added any plugin instances to this project.
                </p>
                <button
                  onClick={() => setShowInstallModal(true)}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Add First Instance
                </button>
              </motion.div>
            ) : (
              <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="space-y-3">
                {instances.map((instance) => (
                  <InstanceCard
                    key={instance.id}
                    instance={instance}
                    onToggle={handleToggle}
                    onUninstall={handleUninstall}
                    onEditConfig={() => setEditingInstance(instance)}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Config Editor Modal */}
        {editingInstance && (
          <ConfigEditor
            instance={editingInstance}
            onSave={(newConfig) => handleConfigSave(editingInstance.id, newConfig)}
            onClose={() => setEditingInstance(null)}
          />
        )}

        {/* Install Modal */}
        <AnimatePresence>
          {showInstallModal && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
              <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                className="w-full max-w-lg bg-[#0a0a0a] border border-white/[0.1] rounded-lg overflow-hidden">
                {/* Modal Header */}
                <div className="px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Zap className="w-5 h-5 text-purple-400" />
                    Install Plugin Instance
                  </h2>
                  <p className="text-sm text-white/40 mt-1 flex items-center gap-2">
                    Project
                    <span className="font-mono bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded text-xs text-white/50">
                      {CURRENT_PROJECT_ID}
                    </span>
                  </p>
                </div>

                {/* Modal Body */}
                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Plugin ID</label>
                    <input type="text" placeholder="e.g. auth-plugin"
                      value={installPluginId} onChange={(e) => setInstallPluginId(e.target.value)}
                      className="w-full rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/20" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Variant (optional)</label>
                    <input type="text" placeholder="A / B"
                      value={installVariant} onChange={(e) => setInstallVariant(e.target.value)}
                      className="w-full rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/20" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Configuration (JSON)</label>
                    <textarea rows={5} value={installConfig} onChange={(e) => setInstallConfig(e.target.value)}
                      className="w-full rounded-md border border-white/[0.08] bg-white/[0.04] px-4 py-2.5 text-sm font-mono text-white focus:outline-none focus:ring-1 focus:ring-white/20 transition-all resize-none placeholder:text-white/20" />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button onClick={handleModalClose}
                      className="px-4 py-2 rounded-md border border-white/[0.1] text-white/70 hover:text-white hover:bg-white/[0.04] transition-colors text-sm">
                      Cancel
                    </button>
                    <button onClick={handleInstall}
                      className="px-5 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-500 transition-colors text-sm font-medium">
                      Install
                    </button>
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
