import React, { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Download, Plus, Package, Sparkles, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useExperiments } from './hooks/useExperiments';
import StatsBar from './components/StatsBar';
import FilterBar from './components/FilterBar';
import ExperimentCard from './components/ExperimentCard';
import CreateExperimentModal from './components/CreateExperimentModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';

const CURRENT_PROJECT_ID = localStorage.getItem('currentProjectId') || 'default-project';

const spring = { type: 'spring', stiffness: 100, damping: 20 };

export default function ABTesting() {
  const navigate = useNavigate();
  const {
    experiments,
    filteredExperiments,
    initialLoading,
    loading,
    filter,
    setFilter,
    searchTerm,
    setSearchTerm,
    statsMap,
    actionLoading,
    totalExperiments,
    runningExperiments,
    conversionLift,
    handleCreate,
    handleToggle,
    handleDelete,
    handleTrackImpression,
    handleTrackConversion,
    handleResolve
  } = useExperiments(CURRENT_PROJECT_ID);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [creating, setCreating] = useState(false);

  const avgConfidence = filteredExperiments.length
    ? Math.round(filteredExperiments.reduce((s, e) => s + (e.confidence || 0), 0) / filteredExperiments.length)
    : 0;

  const experimentCounts = {
    all: totalExperiments,
    running: runningExperiments,
    paused: filteredExperiments.filter(e => e.status === 'paused').length,
    draft: filteredExperiments.filter(e => e.status === 'draft').length
  };

  const exportReport = () => {
    if (filteredExperiments.length === 0) return;
    const csv = [
      ['ID','Name','Status','Traffic %','Variants','Impressions','Conversions'],
      ...filteredExperiments.map(e => [
        e.id, e.name, e.status, e.trafficAllocation,
        e.variants.map(v=>v.name).join(', '),
        statsMap[e.id]?.totalImpressions||0,
        statsMap[e.id]?.totalConversions||0
      ])
    ].map(r=>r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `ab-tests-${new Date().toISOString().slice(0,19)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full min-h-screen bg-[#050505] relative overflow-hidden">
      {/* Ambient Background Orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-purple-600/20 to-blue-600/20 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-purple-500/20 to-blue-500/20 rounded-full blur-3xl translate-x-1/2 translate-y-1/2" />
        <div className="absolute top-1/2 left-1/2 w-[500px] h-[500px] bg-gradient-to-r from-emerald-500/5 to-indigo-500/5 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
      </div>

      <svg className="absolute inset-0 w-full h-full opacity-[0.03] pointer-events-none" viewBox="0 0 1200 800" fill="none">
        <path d="M0 400 Q300 200, 600 400 T1200 200" stroke="#a855f7" strokeWidth="1" />
        <path d="M0 500 Q300 350, 600 500 T1200 350" stroke="#3b82f6" strokeWidth="0.5" />
        <circle cx="1000" cy="150" r="30" stroke="#a855f7" strokeWidth="0.5" />
        <circle cx="200" cy="650" r="25" stroke="#3b82f6" strokeWidth="0.5" />
      </svg>

      <div className="relative z-10">
        <Toaster
          position="top-right"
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
        <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
            className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-10"
          >
            <div className="flex items-center gap-3 sm:gap-4">
              <motion.div
                whileHover={{ rotate: 15, scale: 1.1 }}
                className="w-12 h-12 sm:w-14 sm:h-14 bg-white/[0.03] backdrop-blur-xl border border-purple-500/30 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.2)]"
              >
                <Target className="w-6 h-6 sm:w-7 sm:h-7 text-purple-400" />
              </motion.div>
              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight flex items-center gap-2">
                  A/B Testing
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-purple-400" />
                </h1>
                <p className="text-xs sm:text-sm text-white/50 mt-1">
                  Manage experiments & optimize conversions
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/plugins')}
                className="px-3 py-2 sm:px-4 sm:py-2.5 bg-white/[0.03] backdrop-blur-xl border border-purple-500/20 rounded-xl text-xs sm:text-sm font-medium text-white/80 hover:text-white hover:bg-white/[0.06] transition-all flex items-center gap-2"
              >
                <Package className="w-4 h-4" /> <span className="hidden sm:inline">Plugin Hub</span>
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={exportReport}
                className="px-3 py-2 sm:px-4 sm:py-2.5 bg-white/[0.03] backdrop-blur-xl border border-purple-500/20 rounded-xl text-xs sm:text-sm font-medium text-white/80 hover:text-white hover:bg-white/[0.06] transition-all flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Export
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowCreateModal(true)}
                className="px-3 py-2 sm:px-5 sm:py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl font-bold shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/30 transition-all flex items-center gap-2 text-xs sm:text-sm"
              >
                <Plus className="w-4 h-4" /> <span className="hidden sm:inline">New Experiment</span>
                <span className="sm:hidden">New</span>
              </motion.button>
            </div>
          </motion.div>

          {/* Stats Bar */}
          <StatsBar 
            total={totalExperiments} 
            running={runningExperiments} 
            confidence={avgConfidence} 
            lift={conversionLift} 
          />
          
          {/* Filter Bar */}
          <FilterBar 
            filter={filter} 
            setFilter={setFilter} 
            searchTerm={searchTerm} 
            setSearchTerm={setSearchTerm} 
            experimentCounts={experimentCounts} 
          />

          {/* Loading bar – فضاش همیشه رزرو شده است */}
          <div className="h-1 mb-8">
            {loading && experiments.length > 0 && (
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: '100%' }}
                className="w-full h-full bg-gradient-to-r from-purple-500 via-blue-500 to-purple-500 rounded-full"
              />
            )}
          </div>

          {/* Content – Glass Card Container */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, ...spring }}
            className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl sm:rounded-3xl p-4 sm:p-6 min-h-[300px] sm:min-h-[400px] relative overflow-hidden"
          >
            {/* Card Top Highlight */}
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />

            <AnimatePresence mode="wait">
              {initialLoading ? (
                <motion.div 
                  key="skeleton" 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-6"
                >
                  {[...Array(3)].map((_, i) => (
                    <div 
                      key={i} 
                      className="bg-white/[0.03] border border-white/[0.06] rounded-2xl h-64 animate-pulse p-6 space-y-4"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-white/[0.06]" />
                        <div className="flex-1">
                          <div className="h-5 bg-white/[0.06] rounded w-1/3 mb-2" />
                          <div className="h-3 bg-white/[0.04] rounded w-1/4" />
                        </div>
                        <div className="flex gap-2">
                          <div className="w-20 h-9 rounded-lg bg-white/[0.06]" />
                          <div className="w-20 h-9 rounded-lg bg-white/[0.06]" />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        {[...Array(3)].map((_, j) => (
                          <div key={j} className="h-20 bg-white/[0.04] rounded-xl" />
                        ))}
                      </div>
                    </div>
                  ))}
                </motion.div>
              ) : filteredExperiments.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-center py-24"
                >
                  <div className="w-20 h-20 rounded-full bg-white/[0.03] border border-purple-500/20 flex items-center justify-center mx-auto mb-4 shadow-[0_0_30px_rgba(168,85,247,0.15)]">
                    <Target className="w-10 h-10 text-purple-400/60" />
                  </div>
                  <p className="text-xl font-medium text-white/60">No experiments yet</p>
                  <p className="text-sm text-white/40 mt-1">Create your first A/B test to get started.</p>
                  <motion.button 
                    whileHover={{ scale: 1.05 }} 
                    whileTap={{ scale: 0.95 }} 
                    onClick={() => setShowCreateModal(true)} 
                    className="mt-6 px-6 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl font-medium shadow-lg shadow-purple-500/20 hover:shadow-xl transition-all inline-flex items-center gap-2"
                  >
                    <Zap className="w-4 h-4" />
                    Create Experiment
                  </motion.button>
                </motion.div>
              ) : (
                <motion.div 
                  key="list" 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="space-y-6"
                >
                  {filteredExperiments.map((exp, idx) => (
                    <motion.div
                      key={exp.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05, type: 'spring', stiffness: 100, damping: 15 }}
                    >
                      <ExperimentCard
                        experiment={exp}
                        stats={statsMap[exp.id]}
                        actionLoading={actionLoading}
                        onToggle={handleToggle}
                        onDelete={setDeleteTarget}
                        onImpression={handleTrackImpression}
                        onConversion={handleTrackConversion}
                        onResolve={handleResolve}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Modals */}
        <AnimatePresence>
          {showCreateModal && (
            <CreateExperimentModal 
              onClose={() => setShowCreateModal(false)} 
              onCreate={handleCreate} 
              creating={creating} 
            />
          )}
          {deleteTarget && (
            <DeleteConfirmModal 
              onCancel={() => setDeleteTarget(null)} 
              onConfirm={() => { handleDelete(deleteTarget); setDeleteTarget(null); }} 
            />
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}