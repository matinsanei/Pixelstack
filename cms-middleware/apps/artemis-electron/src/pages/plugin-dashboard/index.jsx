// src/pages/plugin-dashboard/index.jsx
import React, { useEffect, useState } from 'react';
import { fetchPlugins, searchPlugins } from '../../services/pluginApi';
import PluginCard from '../../components/PluginCard';
import PluginDetailModal from '../../components/PluginDetailModal';

export default function PluginDashboard() {
  const [plugins, setPlugins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [filter, setFilter] = useState({ type: '', context: '' });

  useEffect(() => {
    loadPlugins();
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

  const handleInstallFromModal = (pluginId) => {
    window.location.href = `/plugin-installer?pluginId=${pluginId}`;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Plugin Hub</h1>
        <button
          onClick={() => window.location.href = '/plugin-installer'}
          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
        >
          + Install New Plugin
        </button>
      </div>

      {/* Search & Filters */}
      <div className="flex gap-4 mb-6">
        <input
          type="text"
          placeholder="Search plugins..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 border rounded-md px-3 py-2"
        />
        <select
          value={filter.type}
          onChange={(e) => setFilter({ ...filter, type: e.target.value })}
          className="border rounded-md px-3 py-2"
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
          className="border rounded-md px-3 py-2"
        >
          <option value="">All Contexts</option>
          <option value="client">Client</option>
          <option value="server">Server</option>
          <option value="hybrid">Hybrid</option>
        </select>
      </div>

      {/* Plugin Grid */}
      {loading ? (
        <div className="text-center py-12">Loading plugins...</div>
      ) : plugins.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No plugins found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plugins.map((plugin) => (
            <PluginCard
              key={plugin.id}
              plugin={plugin}
              onViewDetails={() => setSelectedPlugin(plugin)}
            />
          ))}
        </div>
      )}

      {/* Modal for details */}
      {selectedPlugin && (
        <PluginDetailModal
          plugin={selectedPlugin}
          onClose={() => setSelectedPlugin(null)}
          onInstall={handleInstallFromModal}
        />
      )}
    </div>
  );
}