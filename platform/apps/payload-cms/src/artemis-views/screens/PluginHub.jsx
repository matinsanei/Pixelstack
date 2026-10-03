import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence, useSpring } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';
import {
  fetchPlugins,
  searchPlugins,
  deletePlugin,
  refreshRegistry,
  getRegistryStats
} from '../shared/pluginApi';
import PluginCard from '../components/PluginCard';
import PluginDetailModal from '../components/PluginDetailModal';
import { Package, Database, Settings, ClipboardCheck, RefreshCw, Trash2, AlertCircle, Sparkles, Search, Filter, Zap, Eraser, Brain } from 'lucide-react';

const CUSTOM_API_BASE = (typeof process !== "undefined" && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || "" || 'http://localhost:3000';

function CountUp({ end, duration = 1.5 }) {
  const [count, setCount] = useState(0);
  const spring = useSpring(0, { stiffness: 70, damping: 20, duration: duration * 1000 });
  useEffect(() => {
    spring.set(end);
    const unsubscribe = spring.on('change', val => setCount(Math.round(val)));
    return () => unsubscribe();
  }, [end, spring]);
  return <span>{count}</span>;
}

function StatCard({ value, label, icon: Icon, color, delay = 0 }) {
  return (
    <div className="bg-white/[0.04] border border-white/[0.08] rounded-lg p-4">
      <div className="flex items-center gap-3 mb-2">
        <div className={`w-9 h-9 rounded-md flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
        <span className="text-xs text-white/50 font-medium uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white tabular-nums">
        <CountUp end={value} />
      </div>
    </div>
  );
}

export default function PluginDashboard() {
    const [plugins, setPlugins] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [filter, setFilter] = useState({ type: '', context: '' });
  const [stats, setStats] = useState({ totalPlugins: 0, verified: 0 });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [purging, setPurging] = useState(false);
  const adminTokenRef = React.useRef(null);

  useEffect(() => { loadPlugins(); loadStats(); }, [searchTerm, filter]);

  async function loadPlugins() {
    if (initialLoading) setInitialLoading(true); else setLoading(true);
    try {
      let result;
      if (searchTerm) result = await searchPlugins(searchTerm);
      else result = await fetchPlugins(filter);
      setPlugins(result);
    } catch (err) {
      toast.error('Failed to load plugins.');
    } finally {
      setInitialLoading(false);
      setLoading(false);
    }
  }

  async function loadStats() {
    try { const s = await getRegistryStats(); setStats(s); } catch {}
  }

  const handleRefreshRegistry = async () => {
    setRefreshing(true);
    try { await refreshRegistry(); await loadPlugins(); await loadStats(); toast.success('Registry refreshed.'); }
    catch (err) { toast.error(`Refresh failed: ${err.message}`); }
    finally { setRefreshing(false); }
  };

  const handleDeletePlugin = async (pluginId) => {
    try { await deletePlugin(pluginId); await loadPlugins(); await loadStats(); setShowDeleteConfirm(null); toast.success('Plugin deleted.'); }
    catch (err) { toast.error(`Delete failed: ${err.message}`); }
  };

  const handlePluginCardClick = (plugin) => {
    navigator.clipboard.writeText(plugin.id)
      .then(() => toast.success(`Plugin ID copied: ${plugin.id}`, { duration: 2000 }))
      .catch(() => toast.error('Could not copy ID'));
  };

  const openAdminLoginPopup = () => {
    return new Promise((resolve) => {
      const adminUrl = (typeof process !== "undefined" && process.env.NEXT_PUBLIC_ADMIN_URL) || 'https://admin.pixelstack.cloud';
      const popup = window.open(`${adminUrl}/login?returnTo=artemis`, 'adminLogin', 'width=500,height=600,left=200,top=100');
      const handleMessage = (event) => {
        if (event.data?.type === 'ADMIN_LOGIN_SUCCESS' && event.data?.accessToken) {
          window.removeEventListener('message', handleMessage);
          adminTokenRef.current = event.data.accessToken;
          popup?.close();
          resolve(event.data.accessToken);
        }
      };
      window.addEventListener('message', handleMessage);
      setTimeout(() => { window.removeEventListener('message', handleMessage); resolve(null); }, 300000);
    });
  };

  const handlePurgeCache = async () => {
    let token = adminTokenRef.current;
    if (!token) {
      toast.loading('Please login to admin panel...', { id: 'login' });
      token = await openAdminLoginPopup();
      toast.dismiss('login');
      if (!token) { toast.error('Login cancelled or timed out'); return; }
    }
    setPurging(true);
    try {
      const res = await fetch(`${CUSTOM_API_BASE}/api/cache/purge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) { adminTokenRef.current = null; toast.error('Session expired. Please try again.'); return; }
        throw new Error(data.error || 'Purge failed');
      }
      toast.success('Cache purged successfully');
    } catch (err) { toast.error(`Cache purge failed: ${err.message}`); }
    finally { setPurging(false); }
  };

  const backendCount = useMemo(() => plugins.filter(p => p.backend?.enabled).length, [plugins]);
  const customCount = useMemo(() => plugins.filter(p => p.type === 'custom').length, [plugins]);

  return (
    <div className="min-h-screen bg-[#050505]">
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <Toaster
          position="top-right"
          containerStyle={{ top: 75 }}
          toastOptions={{
            duration: 4000,
            style: { background: '#0a0a0a', color: '#fff', border: '1px solid rgba(255,255,255,0.08)' },
          }}
        />

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/[0.04] border border-white/[0.08] rounded-lg flex items-center justify-center">
              <Package className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white">Plugin Hub</h1>
              <p className="text-sm text-white/40">
                {stats.totalPlugins > 0 ? `${stats.totalPlugins} plugins · ${stats.verified} verified` : 'No plugins installed'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={() => window.location.assign('/admin/artemis/vault')}
              className="px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors text-sm font-medium flex items-center gap-2">
              <Database className="w-4 h-4" /> Vault
            </button>
            <button onClick={() => window.location.assign('/admin/artemis/install')}
              className="px-3 py-2 bg-purple-500/10 border border-purple-500/20 rounded-lg text-purple-300 hover:text-purple-200 hover:bg-purple-500/20 transition-colors text-sm font-medium flex items-center gap-2">
              <Brain className="w-4 h-4" /> AI Generator
            </button>
            <button onClick={() => window.location.assign('/admin/artemis/hub')}
              className="px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors text-sm font-medium flex items-center gap-2">
              <Settings className="w-4 h-4" /> Settings
            </button>
            <button onClick={handleRefreshRegistry} disabled={refreshing}
              className="px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-lg text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors text-sm font-medium flex items-center gap-2 disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button onClick={handlePurgeCache} disabled={purging}
              className="px-3 py-2 bg-white/[0.04] border border-emerald-500/20 rounded-lg text-emerald-400/80 hover:text-emerald-300 hover:bg-emerald-500/10 transition-colors text-sm font-medium flex items-center gap-2 disabled:opacity-50">
              <Eraser className={`w-4 h-4 ${purging ? 'animate-spin' : ''}`} /> Purge Cache
            </button>
            <button onClick={() => window.location.assign('/admin/artemis/install')}
              className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors text-sm font-medium flex items-center gap-2">
              <Zap className="w-4 h-4" /> Install
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <StatCard value={stats.totalPlugins} label="Total Plugins" icon={Package} color="bg-blue-500/20" />
          <StatCard value={stats.verified} label="Verified" icon={Sparkles} color="bg-emerald-500/20" />
          <StatCard value={backendCount} label="With Backend" icon={Database} color="bg-purple-500/20" />
          <StatCard value={customCount} label="Custom" icon={Settings} color="bg-amber-500/20" />
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6 p-3 bg-white/[0.03] border border-white/[0.08] rounded-lg">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              type="text"
              placeholder="Search plugins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white/[0.04] border border-white/[0.08] rounded-md text-white placeholder:text-white/20 focus:outline-none focus:ring-1 focus:ring-white/20 transition-all text-sm"
            />
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <select value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value })}
                className="pl-8 pr-4 py-2 bg-white/[0.04] border border-white/[0.08] rounded-md text-white/80 text-sm cursor-pointer hover:bg-white/[0.08] transition-all appearance-none focus:outline-none">
                <option value="" className="bg-[#0a0a0a]">All Types</option>
                <option value="custom" className="bg-[#0a0a0a]">Custom</option>
                <option value="auth" className="bg-[#0a0a0a]">Auth</option>
                <option value="payment" className="bg-[#0a0a0a]">Payment</option>
                <option value="analytics" className="bg-[#0a0a0a]">Analytics</option>
              </select>
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <select value={filter.context} onChange={(e) => setFilter({ ...filter, context: e.target.value })}
                className="pl-8 pr-4 py-2 bg-white/[0.04] border border-white/[0.08] rounded-md text-white/80 text-sm cursor-pointer hover:bg-white/[0.08] transition-all appearance-none focus:outline-none">
                <option value="" className="bg-[#0a0a0a]">All Contexts</option>
                <option value="client" className="bg-[#0a0a0a]">Client</option>
                <option value="server" className="bg-[#0a0a0a]">Server</option>
                <option value="hybrid" className="bg-[#0a0a0a]">Hybrid</option>
              </select>
            </div>
          </div>
        </div>

        {/* Plugin List */}
        <div className="bg-white/[0.03] border border-white/[0.08] rounded-lg p-5 min-h-[400px]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white/50 uppercase tracking-wide">
              All Plugins {!initialLoading && `(${plugins.length})`}
            </h2>
          </div>

          {loading && plugins.length > 0 && (
            <div className="h-0.5 mb-1">
              <div className="h-full bg-white/20 rounded-full animate-pulse w-full" />
            </div>
          )}

          {initialLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white/[0.04] border border-white/[0.06] rounded-lg h-48 animate-pulse p-5 space-y-3">
                  <div className="h-4 bg-white/[0.06] rounded w-3/4" />
                  <div className="h-3 bg-white/[0.04] rounded w-1/2" />
                  <div className="h-16 bg-white/[0.04] rounded mt-3" />
                </div>
              ))}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {plugins.length === 0 ? (
                <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16">
                  <div className="w-16 h-16 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto mb-4">
                    <Package className="w-8 h-8 text-white/15" />
                  </div>
                  <p className="text-lg font-medium text-white/50">No plugins found</p>
                  <p className="text-sm text-white/30 mt-1">Try adjusting your search or filters</p>
                  <button onClick={() => window.location.assign('/admin/artemis/install')}
                    className="mt-5 px-5 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-500 transition-colors inline-flex items-center gap-2 text-sm font-medium">
                    <Sparkles className="w-4 h-4" /> Install your first plugin
                  </button>
                </motion.div>
              ) : (
                <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {plugins.map((plugin, index) => (
                    <motion.div key={plugin.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.03 }}>
                      <PluginCard
                        plugin={plugin}
                        onCardClick={handlePluginCardClick}
                        onViewDetails={() => setSelectedPlugin(plugin)}
                        onDelete={(id) => setShowDeleteConfirm(id)}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {showDeleteConfirm && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
              <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                className="w-full max-w-md bg-[#0a0a0a] border border-white/[0.1] rounded-lg p-6">
                <div className="flex items-center gap-3 text-red-400 mb-4">
                  <div className="w-10 h-10 rounded-md bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Delete Plugin</h3>
                </div>
                <p className="text-white/50 text-sm mb-6">
                  This action cannot be undone. The plugin and all its instances will be permanently removed.
                </p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setShowDeleteConfirm(null)}
                    className="px-4 py-2 border border-white/[0.1] rounded-md text-white/70 hover:text-white hover:bg-white/[0.04] transition-colors text-sm">
                    Cancel
                  </button>
                  <button onClick={() => handleDeletePlugin(showDeleteConfirm)}
                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-500 flex items-center gap-2 text-sm font-medium transition-colors">
                    <Trash2 className="w-4 h-4" /> Delete
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Plugin Detail Modal */}
        <AnimatePresence>
          {selectedPlugin && (
            <PluginDetailModal
              plugin={selectedPlugin}
              onClose={() => setSelectedPlugin(null)}
              onInstall={(pluginId) => window.location.assign('/admin/artemis/install?pluginId=' + pluginId)}
              onDelete={() => setShowDeleteConfirm(selectedPlugin.id)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
