// src/components/PluginDetailModal.jsx
import React, { useState, useEffect } from 'react';
import {
  fetchInstances,
  toggleInstance,
  uninstallInstance,
  updateInstanceConfig,
  getHealthStatus,
  getABTestStatus,
} from '../services/pluginApi';
import { Trash2, X } from 'lucide-react';

export default function PluginDetailModal({ plugin, onClose, onInstall, onDelete }) {
  const [instance, setInstance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [health, setHealth] = useState(null);
  const [abStatus, setAbStatus] = useState(null);
  const [showConfigEditor, setShowConfigEditor] = useState(false);
  const [configJson, setConfigJson] = useState('');

  const isPluginInstalled = !!(plugin.sourceType && plugin.registeredAt);
  const currentProjectId = localStorage.getItem('currentProjectId') || 'default-project';

  const loadInstance = async () => {
    setLoading(true);
    try {
      const instances = await fetchInstances(currentProjectId);
      const instancesArray = Array.isArray(instances) ? instances : [];
      const found = instancesArray.find((inst) => inst.pluginId === plugin.id);
      setInstance(found || null);
      if (found) {
        const healthData = await getHealthStatus(found.id);
        setHealth(healthData);
        const abData = await getABTestStatus(plugin.id);
        setAbStatus(abData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInstance();
  }, [plugin.id]);

  const handleToggle = async () => {
    if (!instance) return;
    setActionLoading(true);
    try {
      const updated = await toggleInstance(instance.id, !instance.enabled);
      setInstance(updated);
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUninstall = async () => {
    if (!instance) return;
    if (!confirm(`Are you sure you want to uninstall ${plugin.displayName} from this project?`)) return;
    setActionLoading(true);
    try {
      await uninstallInstance(instance.id);
      setInstance(null);
      loadInstance();
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfigSave = async () => {
    try {
      const newConfig = JSON.parse(configJson);
      await updateInstanceConfig(instance.id, newConfig);
      setShowConfigEditor(false);
      loadInstance();
    } catch (err) {
      alert('Invalid JSON or update failed');
    }
  };

  const openConfigEditor = () => {
    setConfigJson(JSON.stringify(instance?.config || {}, null, 2));
    setShowConfigEditor(true);
  };

  const handleDeleteFromRegistry = () => {
    if (!confirm(`⚠️ WARNING: This will permanently delete "${plugin.displayName}" from the registry.\n\nAll instances of this plugin will also be removed. This action cannot be undone.`)) {
      return;
    }
    onDelete?.(plugin.id);
    onClose();
  };

  const handlePrimaryAction = () => {
    if (instance) return;
    if (isPluginInstalled) {
      window.location.href = `/component-vault?pluginId=${plugin.id}`;
    } else {
      window.location.href = `/plugin-installer?pluginId=${plugin.id}`;
    }
  };

  const getPrimaryButtonText = () => {
    if (instance) return null;
    if (isPluginInstalled) return 'Add Instance to Project';
    return 'Install Plugin';
  };

  const renderInstanceControls = () => {
    if (!instance) return null;
    return (
      <div className="mt-6 p-5 bg-gradient-to-br from-gray-50 to-white rounded-xl border border-gray-200 shadow-sm">
        <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
          <span className="w-1 h-5 bg-blue-500 rounded-full"></span>
          Instance Management
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex justify-between items-center p-2 bg-white rounded-lg shadow-sm">
              <span className="font-medium text-gray-600">Status</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  instance.enabled
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {instance.enabled ? 'Active' : 'Disabled'}
              </span>
            </div>
            <div className="flex justify-between items-center p-2 bg-white rounded-lg shadow-sm">
              <span className="font-medium text-gray-600">Health</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  health?.status === 'healthy'
                    ? 'bg-emerald-100 text-emerald-700'
                    : health?.status === 'unhealthy'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {health?.status || 'unknown'}
              </span>
            </div>
            <div className="flex justify-between items-center p-2 bg-white rounded-lg shadow-sm">
              <span className="font-medium text-gray-600">A/B Variant</span>
              <span className="text-gray-800 font-mono">
                {instance.variant || 'default'}
              </span>
            </div>
            {abStatus?.supportsAB && (
              <div className="flex justify-between items-center p-2 bg-white rounded-lg shadow-sm">
                <span className="font-medium text-gray-600">Available Variants</span>
                <span className="text-gray-800">
                  {abStatus.variants?.join(', ') || 'A, B'}
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={handleToggle}
              disabled={actionLoading}
              className={`inline-flex items-center px-4 py-1.5 rounded-md text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-offset-1 ${
                instance.enabled
                  ? 'bg-amber-500 hover:bg-amber-600 text-white focus:ring-amber-400'
                  : 'bg-emerald-500 hover:bg-emerald-600 text-white focus:ring-emerald-400'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {instance.enabled ? 'Disable' : 'Enable'}
            </button>
            <button
              onClick={openConfigEditor}
              className="inline-flex items-center px-4 py-1.5 rounded-md text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-all focus:outline-none focus:ring-2 focus:ring-blue-400"
            >
              Edit Config
            </button>
            <button
              onClick={handleUninstall}
              disabled={actionLoading}
              className="inline-flex items-center px-4 py-1.5 rounded-md text-sm font-medium bg-red-600 hover:bg-red-700 text-white transition-all focus:outline-none focus:ring-2 focus:ring-red-400 disabled:opacity-50"
            >
              Uninstall from Project
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto animate-in fade-in zoom-in duration-200">
        {/* Header with accent border */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-gray-100 px-6 py-5 rounded-t-2xl z-10">
          <div className="flex justify-between items-start">
            <div className="pr-6">
              <h2 className="text-2xl font-bold text-gray-900 tracking-tight">
                {plugin.displayName || plugin.name}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-gray-500">v{plugin.version}</span>
                <span className="text-gray-300">•</span>
                <span className="text-sm text-gray-500">by {plugin.author}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDeleteFromRegistry}
                className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                title="Delete plugin from registry"
              >
                <Trash2 className="w-5 h-5" />
              </button>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Description */}
          <div className="bg-gray-50 rounded-xl p-4 -mt-2">
            <p className="text-gray-700 leading-relaxed">{plugin.description}</p>
          </div>

          {/* Meta information grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <span className="text-xs text-gray-500 uppercase tracking-wide">License</span>
              <p className="text-gray-800 font-medium mt-1">{plugin.license}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <span className="text-xs text-gray-500 uppercase tracking-wide">Type</span>
              <p className="text-gray-800 font-medium mt-1">{plugin.type}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <span className="text-xs text-gray-500 uppercase tracking-wide">Context</span>
              <p className="text-gray-800 font-medium mt-1">{plugin.context}</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-center">
              <span className="text-xs text-gray-500 uppercase tracking-wide">Tags</span>
              <p className="text-gray-800 font-medium mt-1 truncate">
                {plugin.tags?.join(', ') || '-'}
              </p>
            </div>
          </div>

          {/* Config schema (if any) */}
          {plugin.configSchema?.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1">
                <span>⚙️</span> Configuration Schema
              </h3>
              <pre className="bg-gray-900 text-gray-100 p-4 rounded-xl text-xs overflow-auto max-h-48 font-mono">
                {JSON.stringify(plugin.configSchema, null, 2)}
              </pre>
            </div>
          )}

          {/* Instance section */}
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-pulse flex flex-col items-center gap-2">
                <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-gray-500 text-sm">Loading instance info...</span>
              </div>
            </div>
          ) : (
            <>
              {renderInstanceControls()}
              {!instance && (
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 mt-6">
                  <button
                    onClick={onClose}
                    className="px-5 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition font-medium"
                  >
                    Close
                  </button>
                  <button
                    onClick={handlePrimaryAction}
                    className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition font-medium shadow-sm"
                  >
                    {getPrimaryButtonText()}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Config editor modal */}
      {showConfigEditor && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-5 border-b border-gray-100">
              <h3 className="text-xl font-bold text-gray-900">Edit Configuration</h3>
              <p className="text-sm text-gray-500 mt-1">Modify JSON configuration for this instance</p>
            </div>
            <div className="p-6">
              <textarea
                value={configJson}
                onChange={(e) => setConfigJson(e.target.value)}
                rows={12}
                className="w-full font-mono text-sm border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
              <button
                onClick={() => setShowConfigEditor(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfigSave}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition shadow-sm"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}