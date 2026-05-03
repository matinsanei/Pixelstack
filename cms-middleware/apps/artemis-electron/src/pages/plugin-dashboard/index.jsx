// src/pages/plugin-dashboard/index.jsx
import React, { useEffect, useState } from 'react';
import { 
  fetchPlugins, 
  searchPlugins, 
  deletePlugin, 
  refreshRegistry,
  getRegistryStats 
} from '../../services/pluginApi';
import PluginCard from '../../components/PluginCard';
import PluginDetailModal from '../../components/PluginDetailModal';
import { Package, Database, Settings, RefreshCw, Trash2, AlertCircle } from 'lucide-react';

export default function PluginDashboard() {
  const [plugins, setPlugins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [filter, setFilter] = useState({ type: '', context: '' });
  const [stats, setStats] = useState({ totalPlugins: 0, verified: 0 });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadPlugins();
    loadStats();
  }, [searchTerm, filter]);

  async function loadPlugins() {
    setLoading(true);
    try {
      let result;
      if (searchTerm) {
        result = await searchPlugins(searchTerm);
      } else {
        result = await fetchPlugins(filter);
      }
      setPlugins(result);
    } catch (err) {
      console.error(err);
      alert('Failed to load plugins');
    } finally {
      setLoading(false);
    }
  }

  async function loadStats() {
    try {
      const statsData = await getRegistryStats();
      setStats(statsData);
    } catch (err) {
      console.error('Failed to load stats', err);
    }
  }

  const handleRefreshRegistry = async () => {
    setRefreshing(true);
    try {
      await refreshRegistry();
      await loadPlugins();
      await loadStats();
      alert('Registry refreshed successfully');
    } catch (err) {
      alert('Failed to refresh registry: ' + err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeletePlugin = async (pluginId) => {
    try {
      await deletePlugin(pluginId);
      await loadPlugins();
      await loadStats();
      setShowDeleteConfirm(null);
      alert('Plugin deleted from registry');
    } catch (err) {
      alert('Failed to delete plugin: ' + err.message);
    }
  };

  const handleInstallFromModal = (pluginId) => {
    window.location.href = `/plugin-installer?pluginId=${pluginId}`;
  };

  const handleViewComponentVault = () => {
    window.location.href = '/component-vault';
  };

  const handleViewSettings = () => {
    window.location.href = '/settings';
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header with Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
            <Package className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Plugin Hub</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {stats.totalPlugins} plugins • {stats.verified} verified
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleViewComponentVault}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors"
            title="Manage plugin instances"
          >
            <Database className="w-4 h-4" />
            Component Vault
          </button>
          
          <button
            onClick={handleViewSettings}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
          
          <button
            onClick={handleRefreshRegistry}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            title="Refresh registry from disk"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          
          <button
            onClick={() => window.location.href = '/plugin-installer'}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            + Install New Plugin
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="text-2xl font-bold text-gray-900 dark:text-white">{stats.totalPlugins}</div>
          <div className="text-sm text-gray-500 dark:text-gray-400">Total Plugins</div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">{stats.verified}</div>
          <div className="text-sm text-gray-500 dark:text-gray-400">Verified</div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
            {plugins.filter(p => p.backend?.enabled).length}
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400">With Backend</div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
            {plugins.filter(p => p.type === 'custom').length}
          </div>
          <div className="text-sm text-gray-500 dark:text-gray-400">Custom Plugins</div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <input
          type="text"
          placeholder="Search plugins by name or description..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <select
          value={filter.type}
          onChange={(e) => setFilter({ ...filter, type: e.target.value })}
          className="border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
        >
          <option value="">All Types</option>
          <option value="custom">Custom</option>
          <option value="auth">Auth</option>
          <option value="payment">Payment</option>
          <option value="analytics">Analytics</option>
        </select>
        <select
          value={filter.context}
          onChange={(e) => setFilter({ ...filter, context: e.target.value })}
          className="border border-gray-300 dark:border-gray-600 rounded-lg px-4 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
        >
          <option value="">All Contexts</option>
          <option value="client">Client</option>
          <option value="server">Server</option>
          <option value="hybrid">Hybrid</option>
        </select>
      </div>

      {/* Plugin Grid */}
      {loading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      ) : plugins.length === 0 ? (
        <div className="text-center py-20 text-gray-500 dark:text-gray-400">
          <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>No plugins found.</p>
          <button
            onClick={() => window.location.href = '/plugin-installer'}
            className="mt-3 text-blue-600 hover:text-blue-700 text-sm"
          >
            Install your first plugin →
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plugins.map((plugin) => (
            <PluginCard
              key={plugin.id}
              plugin={plugin}
              onViewDetails={() => setSelectedPlugin(plugin)}
              onDelete={(id) => setShowDeleteConfirm(id)}
              
            />
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-lg font-semibold">Delete Plugin</h3>
            </div>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Are you sure you want to delete this plugin from the registry?<br />
              This action cannot be undone and will remove all instances of this plugin.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteConfirm(null)}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeletePlugin(showDeleteConfirm)}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete Plugin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal for details */}
      {selectedPlugin && (
        <PluginDetailModal
          plugin={selectedPlugin}
          onClose={() => setSelectedPlugin(null)}
          onInstall={handleInstallFromModal}
          onDelete={() => setShowDeleteConfirm(selectedPlugin.id)}
        />
      )}
    </div>
  );
}