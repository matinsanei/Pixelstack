// src/pages/plugin-dashboard/index.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useSpring } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';
import { 
  fetchPlugins, 
  searchPlugins, 
  deletePlugin, 
  refreshRegistry,
  getRegistryStats 
} from '../../services/pluginApi';
import PluginCard from '../../components/PluginCard';
import PluginDetailModal from '../../components/PluginDetailModal';
import { Package, Database, Settings, RefreshCw, Trash2, AlertCircle, Sparkles, Search, Filter } from 'lucide-react';

// ==========================================
// کامپوننت‌های داخلی
// ==========================================

// شمارنده انیمیشنی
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

// رنگ‌های ثابت برای Tailwind (بدون string interpolation)
const colorMap = {
  blue:   { iconBg: 'bg-blue-500/15', text: 'text-blue-400', dot: 'bg-blue-400' },
  green:  { iconBg: 'bg-emerald-500/15', text: 'text-emerald-400', dot: 'bg-emerald-400' },
  purple: { iconBg: 'bg-purple-500/15', text: 'text-purple-400', dot: 'bg-purple-400' },
  orange: { iconBg: 'bg-orange-500/15', text: 'text-orange-400', dot: 'bg-orange-400' }
};

// کارت آمار – ساده، جمع‌وجور، بدون فضای خالی
function StatCard({ value, label, gradient, icon: Icon, delay = 0 }) {
  const colors = colorMap[gradient] || colorMap.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 120, damping: 18 }}
      className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.04] backdrop-blur-xl px-5 py-4 hover:bg-white/[0.06] transition-colors"
    >
      <div className={`inline-flex p-2.5 rounded-xl ${colors.iconBg}`}>
        {Icon && <Icon className={`w-5 h-5 ${colors.text}`} />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-2xl font-bold text-white tabular-nums">
          <CountUp end={value} />
        </div>
        <p className="text-xs text-white/50 font-medium truncate">{label}</p>
      </div>
      <div className={`w-1.5 h-1.5 rounded-full ${colors.dot} opacity-60`} />
    </motion.div>
  );
}

// ==========================================
// صفحه اصلی Plugin Dashboard
// ==========================================
export default function PluginDashboard() {
  const navigate = useNavigate();
  const [plugins, setPlugins] = useState([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlugin, setSelectedPlugin] = useState(null);
  const [filter, setFilter] = useState({ type: '', context: '' });
  const [stats, setStats] = useState({ totalPlugins: 0, verified: 0 });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { loadPlugins(); loadStats(); }, [searchTerm, filter]);

  async function loadPlugins() {
    if (initialLoading) setInitialLoading(true);
    else setLoading(true);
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
    try { 
      const statsData = await getRegistryStats();
      setStats(statsData);
    } catch (err) { /* silent */ }
  }

  const handleRefreshRegistry = async () => {
    setRefreshing(true);
    try {
      await refreshRegistry();
      await loadPlugins();
      await loadStats();
      toast.success('Registry refreshed.');
    } catch (err) {
      toast.error(`Refresh failed: ${err.message}`);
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
      toast.success('Plugin deleted.');
    } catch (err) {
      toast.error(`Delete failed: ${err.message}`);
    }
  };

  const handleInstallFromModal = (pluginId) => navigate(`/plugin-installer?pluginId=${pluginId}`);
  const handleViewComponentVault = () => navigate('/component-vault');
  const handleViewSettings = () => navigate('/settings');

  const backendCount = useMemo(() => plugins.filter(p => p.backend?.enabled).length, [plugins]);
  const customCount = useMemo(() => plugins.filter(p => p.type === 'custom').length, [plugins]);

  return (
    <div className="min-h-screen bg-[var(--color-background)] relative overflow-hidden">
      {/* Ambient Background Orbs */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-emerald-500/10 to-blue-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />
      
      <div className="w-full max-w-7xl mx-auto p-6 sm:p-8 relative z-10">
        <Toaster position="top-right" toastOptions={{ duration: 4000 }} />

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5 mb-8"
        >
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-12 h-12 bg-gradient-to-br from-blue-600 via-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-xl shadow-purple-500/25"
            >
              <Package className="w-6 h-6 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                Plugin Hub
                <Sparkles className="w-6 h-6 text-yellow-400" />
              </h1>
              <p className="text-sm text-white/50 mt-1">
                {stats.totalPlugins > 0 ? `${stats.totalPlugins} plugins · ${stats.verified} verified` : 'Loading registry...'}
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2.5">
            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={handleViewComponentVault} className="px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/80 hover:bg-white/10 transition-colors text-sm font-medium flex items-center gap-2">
              <Database className="w-4 h-4" /> Vault
            </motion.button>
            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={handleViewSettings} className="px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/80 hover:bg-white/10 transition-colors text-sm font-medium flex items-center gap-2">
              <Settings className="w-4 h-4" /> Settings
            </motion.button>
            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={handleRefreshRegistry} disabled={refreshing} className="px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white/80 hover:bg-white/10 transition-colors text-sm font-medium flex items-center gap-2 disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </motion.button>
            <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={() => navigate('/plugin-installer')} className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg shadow-purple-500/20 hover:shadow-xl transition-shadow font-bold text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Install Plugin
            </motion.button>
          </div>
        </motion.div>

        {/* Stats Bar – کامپکت و یکدست */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.08 } } }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
        >
          <StatCard value={stats.totalPlugins} label="Total Plugins" gradient="blue" icon={Package} delay={0} />
          <StatCard value={stats.verified} label="Verified" gradient="green" icon={Sparkles} delay={0.1} />
          <StatCard value={backendCount} label="With Backend" gradient="purple" icon={Database} delay={0.2} />
          <StatCard value={customCount} label="Custom Plugins" gradient="orange" icon={Settings} delay={0.3} />
        </motion.div>

        {/* Search & Filters */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-3 mb-8 p-3 bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] rounded-2xl"
        >
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              type="text"
              placeholder="Search plugins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-transparent border border-white/[0.06] rounded-xl text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 transition-all text-sm"
            />
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <select
                value={filter.type}
                onChange={(e) => setFilter({ ...filter, type: e.target.value })}
                className="pl-9 pr-4 py-2.5 bg-transparent border border-white/[0.06] rounded-xl text-white/80 text-sm cursor-pointer hover:bg-white/5 transition-colors appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="" className="bg-gray-900">All Types</option>
                <option value="custom" className="bg-gray-900">Custom</option>
                <option value="auth" className="bg-gray-900">Auth</option>
                <option value="payment" className="bg-gray-900">Payment</option>
                <option value="analytics" className="bg-gray-900">Analytics</option>
              </select>
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <select
                value={filter.context}
                onChange={(e) => setFilter({ ...filter, context: e.target.value })}
                className="pl-9 pr-4 py-2.5 bg-transparent border border-white/[0.06] rounded-xl text-white/80 text-sm cursor-pointer hover:bg-white/5 transition-colors appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="" className="bg-gray-900">All Contexts</option>
                <option value="client" className="bg-gray-900">Client</option>
                <option value="server" className="bg-gray-900">Server</option>
                <option value="hybrid" className="bg-gray-900">Hybrid</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* Plugin Grid */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wide">
              All Plugins {!initialLoading && `(${plugins.length})`}
            </h2>
          </div>

          {/* Loading bar with reserved space */}
          <div className="h-0.5 mb-6">
            {loading && plugins.length > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                className="h-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-full"
              />
            )}
          </div>

          {initialLoading ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
            >
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white/[0.03] border border-white/[0.06] rounded-2xl h-48 animate-pulse p-5 space-y-3">
                  <div className="h-4 bg-white/[0.06] rounded w-3/4" />
                  <div className="h-3 bg-white/[0.04] rounded w-1/2" />
                  <div className="h-16 bg-white/[0.04] rounded mt-3" />
                </div>
              ))}
            </motion.div>
          ) : (
            <AnimatePresence mode="wait">
              {plugins.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-center py-16"
                >
                  <Package className="w-16 h-16 mx-auto mb-4 text-white/10" />
                  <p className="text-lg font-medium text-white/50">No plugins found</p>
                  <p className="text-sm text-white/30 mt-1">Try adjusting your search or filters</p>
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate('/plugin-installer')}
                    className="mt-5 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg inline-flex items-center gap-2 text-sm font-medium"
                  >
                    <Sparkles className="w-4 h-4" /> Install your first plugin
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div
                  key="grid"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                >
                  {plugins.map((plugin, index) => (
                    <motion.div
                      key={plugin.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04, type: 'spring', stiffness: 100, damping: 15 }}
                    >
                      <PluginCard
                        plugin={plugin}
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
                className="w-full max-w-md bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl p-6 shadow-2xl"
              >
                <div className="flex items-center gap-3 text-red-500 mb-4">
                  <AlertCircle className="w-6 h-6" />
                  <h3 className="text-lg font-semibold text-[var(--color-foreground)]">Delete Plugin</h3>
                </div>
                <p className="text-[var(--color-muted-foreground)] text-sm mb-6">
                  This action cannot be undone. The plugin and all its instances will be permanently removed.
                </p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setShowDeleteConfirm(null)} className="px-4 py-2.5 border border-[var(--color-border)] rounded-xl text-[var(--color-foreground)] hover:bg-[var(--color-muted)] transition-colors text-sm">Cancel</button>
                  <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={() => handleDeletePlugin(showDeleteConfirm)} className="px-4 py-2.5 bg-red-600 text-white rounded-xl shadow-lg shadow-red-500/20 flex items-center gap-2 text-sm font-medium">
                    <Trash2 className="w-4 h-4" /> Delete
                  </motion.button>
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
              onInstall={handleInstallFromModal}
              onDelete={() => setShowDeleteConfirm(selectedPlugin.id)}
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}