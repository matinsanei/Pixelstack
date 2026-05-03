import React, { useEffect, useState } from 'react';
import {
  fetchInstances,
  uninstallInstance,
  toggleInstance,
  updateInstanceConfig,
  installPlugin,
} from '../../services/pluginApi';
import InstanceCard from '../../components/InstanceCard';
import ConfigEditor from '../../components/ConfigEditor';

const CURRENT_PROJECT_ID = localStorage.getItem('currentProjectId') || 'default-project';

export default function ComponentVault() {
  const [instances, setInstances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingInstance, setEditingInstance] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installPluginId, setInstallPluginId] = useState('');
  const [installVariant, setInstallVariant] = useState('');
  const [installConfig, setInstallConfig] = useState('{}');

  // بارگذاری نمونه‌ها با bypassCache = true تا همیشه دیتای تازه بیاید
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

  // بررسی پارامتر pluginId در URL برای باز کردن خودکار مودال نصب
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
    try {
      await toggleInstance(instanceId, enabled);
      await loadInstances();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUninstall = async (instanceId) => {
    if (!confirm('Are you sure you want to uninstall this plugin?')) return;
    try {
      await uninstallInstance(instanceId);
      await loadInstances();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleConfigSave = async (instanceId, newConfig) => {
    try {
      await updateInstanceConfig(instanceId, newConfig);
      await loadInstances();
      setEditingInstance(null);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleInstall = async () => {
    try {
      const config = JSON.parse(installConfig);
      await installPlugin(installPluginId, CURRENT_PROJECT_ID, config, installVariant || undefined);
      await loadInstances();
      setShowInstallModal(false);
      setInstallPluginId('');
      setInstallVariant('');
      setInstallConfig('{}');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleModalClose = () => {
    setShowInstallModal(false);
    setInstallPluginId('');
    setInstallVariant('');
    setInstallConfig('{}');
    // حذف پارامتر pluginId از URL بدون رفرش صفحه
    const url = new URL(window.location.href);
    url.searchParams.delete('pluginId');
    window.history.replaceState({}, '', url.toString());
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Component Vault</h1>
        <button
          onClick={() => setShowInstallModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          + Add Plugin Instance
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12">Loading instances...</div>
      ) : instances.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          No plugins installed for this project.
          <button
            onClick={() => setShowInstallModal(true)}
            className="block mx-auto mt-4 text-blue-600 hover:underline"
          >
            Click here to add your first plugin instance →
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {instances.map((instance) => (
            <InstanceCard
              key={instance.id}
              instance={instance}
              onToggle={handleToggle}
              onUninstall={handleUninstall}
              onEditConfig={() => setEditingInstance(instance)}
            />
          ))}
        </div>
      )}

      {/* Config Editor Modal */}
      {editingInstance && (
        <ConfigEditor
          instance={editingInstance}
          onSave={(newConfig) => handleConfigSave(editingInstance.id, newConfig)}
          onClose={() => setEditingInstance(null)}
        />
      )}

      {/* Install New Instance Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Install Plugin Instance</h2>
            <p className="text-sm text-gray-500 mb-3">
              Project: <span className="font-mono bg-gray-100 px-1 rounded">{CURRENT_PROJECT_ID}</span>
            </p>
            <input
              type="text"
              placeholder="Plugin ID"
              value={installPluginId}
              onChange={(e) => setInstallPluginId(e.target.value)}
              className="w-full border rounded-md px-3 py-2 mb-3"
            />
            <input
              type="text"
              placeholder="Variant (A/B) - optional"
              value={installVariant}
              onChange={(e) => setInstallVariant(e.target.value)}
              className="w-full border rounded-md px-3 py-2 mb-3"
            />
            <textarea
              placeholder='Configuration JSON (e.g., {"title":"Hello"})'
              value={installConfig}
              onChange={(e) => setInstallConfig(e.target.value)}
              rows={4}
              className="w-full border rounded-md px-3 py-2 mb-4 font-mono text-sm"
            />
            <div className="flex justify-end gap-3">
              <button onClick={handleModalClose} className="px-4 py-2 border rounded-md hover:bg-gray-50">
                Cancel
              </button>
              <button onClick={handleInstall} className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                Install
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}