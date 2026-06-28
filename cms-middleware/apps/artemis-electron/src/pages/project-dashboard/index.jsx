import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Bell, Layers, Sparkles } from 'lucide-react';
import { useDashboardMetrics } from './hooks/useDashboardMetrics';
import MetricsGrid from './components/MetricsGrid';
import QuickActions from './components/QuickActions';
import ActiveProjects from './components/ActiveProjects';
import PerformanceAnalytics from './components/PerformanceAnalytics';
import RequestStatistics from './components/RequestStatistics';
import RecentActivity from './components/RecentActivity';
import PluginCTA from './components/PluginCTA';
import StatusBanner from './components/StatusBanner';

const spring = { type: 'spring', stiffness: 100, damping: 20 };

export default function ProjectDashboard() {
  const navigate = useNavigate();
  const { metrics, loading } = useDashboardMetrics();

  return (
    <div className="w-full min-h-screen bg-[#050505] relative overflow-hidden">
      {/* Ambient Background Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />
        <div className="absolute top-1/2 left-1/2 w-[500px] h-[500px] bg-gradient-to-r from-emerald-500/5 to-indigo-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      </div>

      {/* Circuit Pattern Overlay */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.03] pointer-events-none" viewBox="0 0 1200 800" fill="none">
        <path d="M0 400 Q300 200, 600 400 T1200 200" stroke="#a855f7" strokeWidth="1" />
        <path d="M0 500 Q300 350, 600 500 T1200 350" stroke="#3b82f6" strokeWidth="0.5" />
        <circle cx="1000" cy="150" r="30" stroke="#a855f7" strokeWidth="0.5" />
        <circle cx="200" cy="650" r="25" stroke="#3b82f6" strokeWidth="0.5" />
      </svg>

      <div className="relative z-10 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6"
        >
          <div className="flex items-center gap-3 sm:gap-4">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-14 h-14 sm:w-20 sm:h-20 lg:w-24 lg:h-24 flex items-center justify-center overflow-hidden flex-shrink-0"
            >
              <img
                src="/logo.png"
                alt="PixelStack Logo"
                className="w-full h-full object-contain"
              />
            </motion.div>
            <div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                PixelStack Enterprise
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400" />
              </h1>
              <p className="text-xs sm:text-sm text-white/60 mt-1">
                Plugin-Driven Development Environment · v3.2.1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="px-3 py-2 sm:px-5 sm:py-3 bg-white/[0.03] backdrop-blur-xl border border-purple-500/20 rounded-xl text-xs sm:text-sm font-semibold text-white/80 hover:text-white hover:bg-white/[0.06] flex items-center gap-2 transition-all"
            >
              <Bell className="w-4 h-4" /> <span className="hidden sm:inline">3 Alerts</span>
              <span className="sm:hidden">3</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/settings')}
              className="px-3 py-2 sm:px-5 sm:py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl text-xs sm:text-sm font-bold shadow-lg hover:shadow-xl hover:shadow-purple-500/25 flex items-center gap-2 transition-all"
            >
              <Settings className="w-4 h-4" /> <span className="hidden sm:inline">Settings</span>
            </motion.button>
          </div>
        </motion.div>

        {/* Metrics Grid */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, ...spring }}
          className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl sm:rounded-3xl p-3 sm:p-6 mb-4 sm:mb-6 relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
          <MetricsGrid metrics={metrics} />
        </motion.div>

        {/* Main content grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          <div className="lg:col-span-8 space-y-4 sm:space-y-6">
            <QuickActions navigate={navigate} />
            <ActiveProjects />
            <PerformanceAnalytics metrics={metrics} />
          </div>

          <div className="lg:col-span-4 space-y-4 sm:space-y-6">
            <StatusBanner />
            <RequestStatistics metrics={metrics}>
              <RecentActivity />
            </RequestStatistics>
            <PluginCTA navigate={navigate} />
          </div>
        </div>
      </div>
    </div>
  );
}