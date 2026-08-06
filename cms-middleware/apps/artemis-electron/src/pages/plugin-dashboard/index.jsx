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
import { Package, Database, Settings,ClipboardCheck , RefreshCw, Trash2, AlertCircle, Sparkles, Search, Filter, Zap ,Brain, Eraser } from 'lucide-react';

const SELECTED_PLUGIN_KEY = 'artemis_selected_plugin_id';

// Resolve a sibling service origin. Prefer an explicit env var; otherwise derive
// it from the current host (all services share ONE parent domain), e.g.
// artemis.ghaemplast.com → admin.ghaemplast.com / api.ghaemplast.com.
// Never hardcode the domain so the purge-cache flow works on whichever domain
// Artemis is deployed on.
function deriveSubdomainUrl(envKey, subdomain, fallback) {
  if (import.meta.env[envKey]) return import.meta.env[envKey];
  if (typeof window !== 'undefined') {
    const parts = window.location.hostname.split('.');
    if (parts.length >= 2) {
      return `https://${subdomain}.${parts.slice(1).join('.')}`;
    }
  }
  return fallback;
}

const CUSTOM_API_BASE = deriveSubdomainUrl(
  'VITE_CUSTOM_API_URL',
  'api',
  'https://api.pixelstack.cloud',
);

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
  blue:   { iconBg: 'bg-blue-500/15', text: 'text-blue-400', dot: 'bg-blue-400', glow: 'shadow-[0_0_15px_rgba(59,130,246,0.3)]' },
  green:  { iconBg: 'bg-emerald-500/15', text: 'text-emerald-400', dot: 'bg-emerald-400', glow: 'shadow-[0_0_15px_rgba(16,185,129,0.3)]' },
  purple: { iconBg: 'bg-purple-500/15', text: 'text-purple-400', dot: 'bg-purple-400', glow: 'shadow-[0_0_15px_rgba(168,85,247,0.3)]' },
  orange: { iconBg: 'bg-orange-500/15', text: 'text-orange-400', dot: 'bg-orange-400', glow: 'shadow-[0_0_15px_rgba(249,115,22,0.3)]' }
};

// کارت آمار – با Glassmorphism پیشرفته
function StatCard({ value, label, gradient, icon: Icon, delay = 0 }) {
  const colors = colorMap[gradient] || colorMap.blue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, type: 'spring', stiffness: 120, damping: 18 }}
      whileHover={{ y: -2, scale: 1.02 }}
      className="relative flex items-center gap-4 rounded-2xl border border-purple-500/20 bg-white/[0.02] backdrop-blur-2xl px-5 py-4 hover:bg-white/[0.04] transition-all group cursor-pointer overflow-hidden"
    >
      {/* Card Top Highlight */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      
      <div className={`inline-flex p-2.5 rounded-xl ${colors.iconBg} ${colors.glow}`}>
        {Icon && <Icon className={`w-5 h-5 ${colors.text}`} />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-2xl font-bold text-white tabular-nums">
          <CountUp end={value} />
        </div>
        <p className="text-xs text-white/50 font-medium truncate">{label}</p>
      </div>
      <div className={`w-1.5 h-1.5 rounded-full ${colors.dot} opacity-60 group-hover:opacity-100 transition-opacity`} />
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

const handlePluginCardClick = (plugin) => {
  navigator.clipboard.writeText(plugin.id)
    .then(() => {
      toast.success(
        <span>
          Plugin ID copied:{' '}
          <span className="text-purple-300 font-mono">{plugin.id}</span>
        </span>,
        {
          icon: <ClipboardCheck className="w-4 z-10 h-4 text-emerald-400" />,
          duration: 2000,
          className:
            '!bg-[#1a1a2e] !border !border-purple-500/30 !text-white !rounded-xl !px-4 !py-3 !backdrop-blur-sm !shadow-lg !shadow-purple-500/10',
          style: { background: 'transparent', boxShadow: 'none', border: 'none' },
        }
      );
    })
    .catch(() => {
      toast.error('Could not copy ID', {
        className:
          '!bg-[#1a1a2e] !border !border-red-500/30 !text-white !rounded-xl !px-4 !py-3',
        style: { background: 'transparent' },
      });
    });
};

  const [purging, setPurging] = useState(false);
  const adminTokenRef = React.useRef(null);

  const openAdminLoginPopup = () => {
    return new Promise((resolve) => {
      const popup = window.open(
        `${deriveSubdomainUrl('VITE_ADMIN_URL', 'admin', 'https://admin.pixelstack.cloud')}/login?returnTo=artemis`,
        'adminLogin',
        'width=500,height=600,left=200,top=100'
      );

      const handleMessage = (event) => {
        if (event.data?.type === 'ADMIN_LOGIN_SUCCESS' && event.data?.accessToken) {
          window.removeEventListener('message', handleMessage);
          adminTokenRef.current = event.data.accessToken;
          popup?.close();
          resolve(event.data.accessToken);
        }
      };

      window.addEventListener('message', handleMessage);

      setTimeout(() => {
        window.removeEventListener('message', handleMessage);
        resolve(null);
      }, 300000);
    });
  };

  const handlePurgeCache = async () => {
    let token = adminTokenRef.current;

    if (!token) {
      toast.loading('Please login to admin panel...', { id: 'login' });
      token = await openAdminLoginPopup();
      toast.dismiss('login');
      if (!token) {
        toast.error('Login cancelled or timed out');
        return;
      }
    }

    setPurging(true);
    try {
      const res = await fetch(`${CUSTOM_API_BASE}/api/cache/purge`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          adminTokenRef.current = null;
          toast.error('Session expired. Please try again.');
          return;
        }
        throw new Error(data.error || 'Purge failed');
      }
      toast.success(
        <span>Cache purged — Varnish, Redis & ISR invalidated</span>,
        {
          icon: <Eraser className="w-4 h-4 text-emerald-400" />,
          className: '!bg-[#1a1a2e] !border !border-emerald-500/30 !text-white !rounded-xl !px-4 !py-3',
          duration: 3000,
        }
      );
    } catch (err) {
      toast.error(`Cache purge failed: ${err.message}`);
    } finally {
      setPurging(false);
    }
  };

  const handleInstallFromModal = (pluginId) => navigate(`/plugin-installer?pluginId=${pluginId}`);
  const handleViewComponentVault = () => navigate('/component-vault');
  const handleViewSettings = () => navigate('/settings');

  const backendCount = useMemo(() => plugins.filter(p => p.backend?.enabled).length, [plugins]);
  const customCount = useMemo(() => plugins.filter(p => p.type === 'custom').length, [plugins]);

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
      
      <div className="w-full max-w-7xl mx-auto p-6 sm:p-8 relative z-10">
        <Toaster 
          position="top-right" 
          containerStyle={{ top: 75 }}
          toastOptions={{ 
            duration: 4000,
            style: {
              background: '#0a0a0a',
              color: '#fff',
              border: '1px solid rgba(168,85,247,0.2)',
              backdropFilter: 'blur(20px)',
            }
          }} 
        />

        {/* Header – Glassmorphism */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-5 mb-8"
        >
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-14 h-14 bg-white/[0.03] backdrop-blur-xl border border-purple-500/30 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.2)]"
            >
              <Package className="w-7 h-7 text-purple-400" />
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                Plugin Hub
                <Sparkles className="w-6 h-6 text-purple-400" />
              </h1>
              <p className="text-sm text-white/50 mt-1">
                {stats.totalPlugins > 0 ? `${stats.totalPlugins} plugins · ${stats.verified} verified` : 'Loading registry...'}
              </p>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2.5">
            <motion.button 
              whileHover={{ scale: 1.03 }} 
              whileTap={{ scale: 0.97 }} 
              onClick={handleViewComponentVault} 
              className="px-4 py-2.5 bg-white/[0.03] backdrop-blur-xl border border-purple-500/20 rounded-xl text-white/80 hover:text-white hover:bg-white/[0.06] transition-all text-sm font-medium flex items-center gap-2"
            >
              <Database className="w-4 h-4" /> Vault
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.03 }} 
              whileTap={{ scale: 0.97 }} 
              onClick={handleViewSettings} 
              className="px-4 py-2.5 bg-white/[0.03] backdrop-blur-xl border border-purple-500/20 rounded-xl text-white/80 hover:text-white hover:bg-white/[0.06] transition-all text-sm font-medium flex items-center gap-2"
            >
              <Settings className="w-4 h-4" /> Settings
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.03 }} 
              whileTap={{ scale: 0.97 }} 
              onClick={handleRefreshRegistry} 
              disabled={refreshing} 
              className="px-4 py-2.5 bg-white/[0.03] backdrop-blur-xl border border-purple-500/20 rounded-xl text-white/80 hover:text-white hover:bg-white/[0.06] transition-all text-sm font-medium flex items-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={handlePurgeCache}
              disabled={purging}
              className="px-4 py-2.5 bg-white/[0.03] backdrop-blur-xl border border-emerald-500/20 rounded-xl text-emerald-400/80 hover:text-emerald-300 hover:bg-emerald-500/10 transition-all text-sm font-medium flex items-center gap-2 disabled:opacity-50"
            >
              <Eraser className={`w-4 h-4 ${purging ? 'animate-spin' : ''}`} /> Purge Cache
            </motion.button>
            <motion.button 
              whileHover={{ scale: 1.03 }} 
              whileTap={{ scale: 0.97 }} 
              onClick={() => navigate('/plugin-installer')} 
              className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 transition-all font-bold text-sm flex items-center gap-2"
            >
              <Zap className="w-4 h-4" /> Install Plugin
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/ai-generator')}
              className="relative px-6 py-2.5 bg-white/[0.04] backdrop-blur-md border border-purple-400/30 rounded-xl shadow-[0_4px_20px_rgba(168,85,247,0.2)] hover:shadow-[0_8px_30px_rgba(168,85,247,0.4)] transition-all font-bold text-sm flex items-center gap-2.5 overflow-hidden group"
            >
              {/* پس‌زمینهٔ متحرک هنگام hover */}
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-r from-purple-600/20 to-blue-600/10" />
              <div className="relative z-10 p-1 bg-purple-500/20 rounded-lg shadow-[0_0_10px_rgba(168,85,247,0.6)] group-hover:shadow-[0_0_15px_rgba(168,85,247,0.9)] transition-shadow">
                <Brain className="w-4 h-4 text-purple-300" />
              </div>
              <span className="relative z-10 text-transparent bg-clip-text bg-gradient-to-r from-white to-purple-200">AI Studio</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Stats Bar – Enterprise Glass Cards */}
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

        {/* Search & Filters – Glassmorphism */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-3 mb-8 p-3 bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl"
        >
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              type="text"
              placeholder="Search plugins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 bg-white/[0.03] border border-purple-500/20 rounded-xl text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 transition-all text-sm backdrop-blur-sm"
            />
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <select
                value={filter.type}
                onChange={(e) => setFilter({ ...filter, type: e.target.value })}
                className="pl-9 pr-4 py-2.5 bg-white/[0.03] border border-purple-500/20 rounded-xl text-white/80 text-sm cursor-pointer hover:bg-white/[0.06] transition-all appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500/40 backdrop-blur-sm"
              >
                <option value="" className="bg-[#0a0a0a]">All Types</option>
                <option value="custom" className="bg-[#0a0a0a]">Custom</option>
                <option value="auth" className="bg-[#0a0a0a]">Auth</option>
                <option value="payment" className="bg-[#0a0a0a]">Payment</option>
                <option value="analytics" className="bg-[#0a0a0a]">Analytics</option>
              </select>
            </div>
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
              <select
                value={filter.context}
                onChange={(e) => setFilter({ ...filter, context: e.target.value })}
                className="pl-9 pr-4 py-2.5 bg-white/[0.03] border border-purple-500/20 rounded-xl text-white/80 text-sm cursor-pointer hover:bg-white/[0.06] transition-all appearance-none focus:outline-none focus:ring-2 focus:ring-purple-500/40 backdrop-blur-sm"
              >
                <option value="" className="bg-[#0a0a0a]">All Contexts</option>
                <option value="client" className="bg-[#0a0a0a]">Client</option>
                <option value="server" className="bg-[#0a0a0a]">Server</option>
                <option value="hybrid" className="bg-[#0a0a0a]">Hybrid</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* Plugin Grid – Wrapped in Glass Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-3xl p-6 min-h-[400px] relative overflow-hidden"
        >
          {/* Card Top Highlight */}
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
          
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white/60 uppercase tracking-wide">
              All Plugins {!initialLoading && `(${plugins.length})`}
            </h2>
          </div>

          {/* Loading bar with reserved space */}
          <div className="h-0.5 mb-1">
            {loading && plugins.length > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                className="h-full bg-gradient-to-r from-purple-500 via-blue-500 to-purple-500 rounded-full"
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
                  <div className="w-20 h-20 rounded-full bg-white/[0.03] border border-purple-500/20 flex items-center justify-center mx-auto mb-4 shadow-[0_0_30px_rgba(168,85,247,0.15)]">
                    <Package className="w-10 h-10 text-purple-400/60" />
                  </div>
                  <p className="text-lg font-medium text-white/50">No plugins found</p>
                  <p className="text-sm text-white/30 mt-1">Try adjusting your search or filters</p>
                  <motion.button
                    whileHover={{ scale: 1.03 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => navigate('/plugin-installer')}
                    className="mt-5 px-5 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl shadow-lg shadow-purple-500/20 inline-flex items-center gap-2 text-sm font-medium"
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
                        onCardClick={handlePluginCardClick}
                        onViewDetails={() => setSelectedPlugin(plugin)}   // 👈 فقط با دکمه Details باز میشه
                        onDelete={(id) => setShowDeleteConfirm(id)}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </motion.div>

        {/* Delete Confirmation Modal – Enterprise Glass */}
        <AnimatePresence>
          {showDeleteConfirm && (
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
                className="w-full max-w-md bg-[#0a0a0a] border border-purple-500/30 rounded-2xl p-6 shadow-2xl shadow-purple-500/10 backdrop-blur-xl"
              >
                <div className="flex items-center gap-3 text-red-400 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Delete Plugin</h3>
                </div>
                <p className="text-white/50 text-sm mb-6">
                  This action cannot be undone. The plugin and all its instances will be permanently removed.
                </p>
                <div className="flex justify-end gap-3">
                  <button 
                    onClick={() => setShowDeleteConfirm(null)} 
                    className="px-5 py-2.5 border border-purple-500/20 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.04] transition-all text-sm backdrop-blur-sm"
                  >
                    Cancel
                  </button>
                  <motion.button 
                    whileHover={{ scale: 1.03 }} 
                    whileTap={{ scale: 0.97 }} 
                    onClick={() => handleDeletePlugin(showDeleteConfirm)} 
                    className="px-5 py-2.5 bg-red-600 text-white rounded-xl shadow-lg shadow-red-500/20 hover:shadow-red-500/30 flex items-center gap-2 text-sm font-medium transition-all"
                  >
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