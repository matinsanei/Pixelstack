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
      <div className="mt-6 p-5 bg-[var(--color-muted)] rounded-xl border border-[var(--color-border)]">
        <h3 className="text-lg font-semibold text-[var(--color-foreground)] mb-4 flex items-center gap-2">
          <span className="w-1 h-5 bg-blue-500 rounded-full"></span>
          Instance Management
        </h3>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex justify-between items-center p-2 bg-[var(--color-card)] rounded-lg">
              <span className="font-medium text-[var(--color-muted-foreground)]">Status</span>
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
            <div className="flex justify-between items-center p-2 bg-[var(--color-card)] rounded-lg">
              <span className="font-medium text-[var(--color-muted-foreground)]">Health</span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                  health?.status === 'healthy'
                    ? 'bg-emerald-100 text-emerald-700'
                    : health?.status === 'unhealthy'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-[var(--color-muted)] text-[var(--color-muted-foreground)]'
                }`}
              >
                {health?.status || 'unknown'}
              </span>
            </div>
            <div className="flex justify-between items-center p-2 bg-[var(--color-card)] rounded-lg">
              <span className="font-medium text-[var(--color-muted-foreground)]">A/B Variant</span>
              <span className="text-[var(--color-foreground)] font-mono">
                {instance.variant || 'default'}
              </span>
            </div>
            {abStatus?.supportsAB && (
              <div className="flex justify-between items-center p-2 bg-[var(--color-card)] rounded-lg">
                <span className="font-medium text-[var(--color-muted-foreground)]">Available Variants</span>
                <span className="text-[var(--color-foreground)]">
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
              className="inline-flex items-center px-4 py-1.5 rounded-md text-sm font-medium bg-[var(--color-primary)] hover:opacity-90 text-white transition-all focus:outline-none focus:ring-2 focus:ring-[var(--color-ring)]"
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
      <div className="bg-[var(--color-card)] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto border border-[var(--color-border)]">
        {/* Header */}
        <div className="sticky top-0 bg-[var(--color-card)]/95 backdrop-blur-sm border-b border-[var(--color-border)] px-6 py-5 rounded-t-2xl z-10">
          <div className="flex justify-between items-start">
            <div className="pr-6">
              <h2 className="text-2xl font-bold text-[var(--color-foreground)] tracking-tight">
                {plugin.displayName || plugin.name}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-[var(--color-muted-foreground)]">v{plugin.version}</span>
                <span className="text-[var(--color-muted-foreground)]">•</span>
                <span className="text-sm text-[var(--color-muted-foreground)]">by {plugin.author}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDeleteFromRegistry}
                className="p-2 text-[var(--color-muted-foreground)] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                title="Delete plugin from registry"
              >
                <Trash2 className="w-5 h-5" />
              </button>
              <button
                onClick={onClose}
                className="text-[var(--color-muted-foreground)] hover:text-[var(--color-foreground)] transition-colors p-1 rounded-full hover:bg-[var(--color-muted)]"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Description */}
          <div className="bg-[var(--color-muted)] rounded-xl p-4">
            <p className="text-[var(--color-foreground)] leading-relaxed">{plugin.description}</p>
          </div>

          {/* Meta information grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-[var(--color-muted)] rounded-lg p-3 text-center">
              <span className="text-xs text-[var(--color-muted-foreground)] uppercase tracking-wide">License</span>
              <p className="text-[var(--color-foreground)] font-medium mt-1">{plugin.license}</p>
            </div>
            <div className="bg-[var(--color-muted)] rounded-lg p-3 text-center">
              <span className="text-xs text-[var(--color-muted-foreground)] uppercase tracking-wide">Type</span>
              <p className="text-[var(--color-foreground)] font-medium mt-1">{plugin.type}</p>
            </div>
            <div className="bg-[var(--color-muted)] rounded-lg p-3 text-center">
              <span className="text-xs text-[var(--color-muted-foreground)] uppercase tracking-wide">Context</span>
              <p className="text-[var(--color-foreground)] font-medium mt-1">{plugin.context}</p>
            </div>
            <div className="bg-[var(--color-muted)] rounded-lg p-3 text-center">
              <span className="text-xs text-[var(--color-muted-foreground)] uppercase tracking-wide">Tags</span>
              <p className="text-[var(--color-foreground)] font-medium mt-1 truncate">
                {plugin.tags?.join(', ') || '-'}
              </p>
            </div>
          </div>

          {/* Config schema */}
          {plugin.configSchema?.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-foreground)] mb-2 flex items-center gap-1">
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
                <div className="w-8 h-8 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin"></div>
                <span className="text-[var(--color-muted-foreground)] text-sm">Loading instance info...</span>
              </div>
            </div>
          ) : (
            <>
              {renderInstanceControls()}
              {!instance && (
                <div className="flex justify-end gap-3 pt-4 border-t border-[var(--color-border)] mt-6">
                  <button
                    onClick={onClose}
                    className="px-5 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-foreground)] hover:bg-[var(--color-muted)] transition font-medium"
                  >
                    Close
                  </button>
                  <button
                    onClick={handlePrimaryAction}
                    className="px-5 py-2 bg-[var(--color-primary)] hover:opacity-90 text-white rounded-lg transition font-medium shadow-sm"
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
          <div className="bg-[var(--color-card)] rounded-2xl shadow-xl w-full max-w-2xl border border-[var(--color-border)]">
            <div className="px-6 py-5 border-b border-[var(--color-border)]">
              <h3 className="text-xl font-bold text-[var(--color-foreground)]">Edit Configuration</h3>
              <p className="text-sm text-[var(--color-muted-foreground)] mt-1">Modify JSON configuration for this instance</p>
            </div>
            <div className="p-6">
              <textarea
                value={configJson}
                onChange={(e) => setConfigJson(e.target.value)}
                rows={12}
                className="w-full font-mono text-sm border border-[var(--color-border)] rounded-lg p-3 bg-[var(--color-background)] text-[var(--color-foreground)] focus:ring-2 focus:ring-[var(--color-ring)] focus:border-[var(--color-ring)]"
              />
            </div>
            <div className="px-6 py-4 border-t border-[var(--color-border)] flex justify-end gap-3">
              <button
                onClick={() => setShowConfigEditor(false)}
                className="px-4 py-2 border border-[var(--color-border)] rounded-lg text-[var(--color-foreground)] hover:bg-[var(--color-muted)] transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfigSave}
                className="px-4 py-2 bg-[var(--color-primary)] hover:opacity-90 text-white rounded-lg transition shadow-sm"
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