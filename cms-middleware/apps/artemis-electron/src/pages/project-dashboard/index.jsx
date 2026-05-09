import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Bell, Layers } from 'lucide-react';
import { useDashboardMetrics } from './hooks/useDashboardMetrics';
import MetricsGrid from './components/MetricsGrid';
import QuickActions from './components/QuickActions';
import ActiveProjects from './components/ActiveProjects';
import PerformanceAnalytics from './components/PerformanceAnalytics';
import RequestStatistics from './components/RequestStatistics';
import RecentActivity from './components/RecentActivity';
import PluginCTA from './components/PluginCTA';
import StatusBanner from './components/StatusBanner';

export default function ProjectDashboard() {
  const navigate = useNavigate();
  const { metrics, loading } = useDashboardMetrics();

  return (
    <div className="min-h-screen bg-[var(--color-background)] relative overflow-hidden">
      {/* Ambient Orbs */}
      <div className="absolute top-0 left-0 w-[1000px] h-[1000px] bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[800px] h-[800px] bg-gradient-to-tl from-emerald-500/10 to-indigo-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10 w-full max-w-[1800px] mx-auto p-6 sm:p-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-10"
        >
          <div className="flex items-center gap-4">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              className="w-14 h-14 bg-black rounded-2xl flex items-center justify-center shadow-2xl"
            >
              <Layers className="w-8 h-8 text-white" />
            </motion.div>
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-[var(--color-foreground)] tracking-tight">
                PixelStack Enterprise Artemis
              </h1>
              <p className="text-sm text-[var(--color-muted-foreground)] mt-1">
                Plugin-Driven Development Environment · v3.2.1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="px-5 py-3 bg-[var(--color-card)]/80 backdrop-blur-xl border border-white/[0.08] rounded-xl text-sm font-semibold text-[var(--color-foreground)] hover:shadow-lg flex items-center gap-2"
            >
              <Bell className="w-4 h-4" /> 3 Alerts
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/settings')}
              className="px-5 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-bold shadow-lg hover:shadow-xl flex items-center gap-2"
            >
              <Settings className="w-4 h-4" /> Settings
            </motion.button>
          </div>
        </motion.div>

        {/* Metrics Grid */}
        <MetricsGrid metrics={metrics} />

        {/* Main content grid */}
        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-8 space-y-6">
            <QuickActions navigate={navigate} />
            <ActiveProjects />
            <PerformanceAnalytics metrics={metrics} />
          </div>

          <div className="col-span-12 lg:col-span-4 space-y-6">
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