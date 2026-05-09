import React, { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';
import { Target, Download, Plus, Package } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useExperiments } from './hooks/useExperiments';
import StatsBar from './components/StatsBar';
import FilterBar from './components/FilterBar';
import ExperimentCard from './components/ExperimentCard';
import CreateExperimentModal from './components/CreateExperimentModal';
import DeleteConfirmModal from './components/DeleteConfirmModal';

const CURRENT_PROJECT_ID = localStorage.getItem('currentProjectId') || 'default-project';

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
    <div className="min-h-screen bg-[var(--color-background)] relative overflow-hidden">
      {/* Ambient Background Orbs — هماهنگ با Plugin Dashboard و Instructions */}
      <div className="absolute top-0 left-0 w-[800px] h-[800px] bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-[600px] h-[600px] bg-gradient-to-tl from-emerald-500/10 to-blue-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2 pointer-events-none" />

      <div className="relative z-10">
        <Toaster position="top-right" />
        <div className="max-w-[1800px] mx-auto p-6 sm:p-8">
          {/* Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10"
          >
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-foreground)] mb-2 flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20">
                  <Target className="w-6 h-6 text-white" />
                </div>
                A/B Testing Center
              </h1>
              <p className="text-sm text-[var(--color-muted-foreground)]">
                Manage experiments, analyze variants, and optimize conversions
              </p>
            </div>
            <div className="flex items-center gap-3">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/plugins')}
                className="px-4 py-2.5 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl text-sm hover:bg-[var(--color-muted)] text-[var(--color-foreground)] flex items-center gap-2 transition-colors"
              >
                <Package className="w-4 h-4" /> Plugin Hub
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={exportReport}
                className="px-4 py-2.5 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl text-sm hover:bg-[var(--color-muted)] text-[var(--color-foreground)] flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" /> Export
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setShowCreateModal(true)}
                className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-semibold shadow-lg shadow-purple-500/20 hover:shadow-xl flex items-center gap-2 transition-shadow"
              >
                <Plus className="w-4 h-4" /> New Experiment
              </motion.button>
            </div>
          </motion.div>

          <StatsBar total={totalExperiments} running={runningExperiments} confidence={avgConfidence} lift={conversionLift} />
          <FilterBar filter={filter} setFilter={setFilter} searchTerm={searchTerm} setSearchTerm={setSearchTerm} experimentCounts={experimentCounts} />

          {/* Loading bar – فضاش همیشه رزرو شده است */}
          <div className="h-1 mb-8">
            {loading && experiments.length > 0 && (
              <div className="w-full h-full bg-gradient-to-r from-blue-600 to-purple-600 rounded-full animate-pulse" />
            )}
          </div>

          {/* Content */}
          <AnimatePresence mode="wait">
            {initialLoading ? (
              <motion.div key="skeleton" className="space-y-6">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="bg-[var(--color-muted)] rounded-2xl h-64 animate-pulse" />
                ))}
              </motion.div>
            ) : filteredExperiments.length === 0 ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-24 text-[var(--color-muted-foreground)]"
              >
                <Target className="w-16 h-16 mx-auto mb-4 opacity-30" />
                <p className="text-xl font-medium">No experiments yet</p>
                <p className="text-sm mt-1">Create your first A/B test to get started.</p>
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setShowCreateModal(true)} className="mt-6 px-6 py-2.5 bg-[var(--color-primary)] text-white rounded-xl font-medium">
                  Create Experiment
                </motion.button>
              </motion.div>
            ) : (
              <motion.div key="list" className="space-y-6">
                {filteredExperiments.map((exp, idx) => (
                  <motion.div
                    key={exp.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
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
        </div>

        {/* Modals */}
        <AnimatePresence>
          {showCreateModal && <CreateExperimentModal onClose={() => setShowCreateModal(false)} onCreate={handleCreate} creating={creating} />}
          {deleteTarget && <DeleteConfirmModal onCancel={() => setDeleteTarget(null)} onConfirm={() => { handleDelete(deleteTarget); setDeleteTarget(null); }} />}
        </AnimatePresence>
      </div>
    </div>
  );
}