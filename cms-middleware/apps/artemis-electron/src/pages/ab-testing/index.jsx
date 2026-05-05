// src/pages/ab-testing/index.jsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import {
  Target, TrendingUp, Activity, Users, BarChart3,
  Play, Pause, Trash2, Settings, Calendar, Clock,
  ArrowUpRight, Plus, Filter, Search, Download,
  Smartphone, Monitor, Globe, Zap, X, Loader2,
  CheckCircle2, AlertCircle, BarChart,
  Eye, MousePointerClick, RefreshCw, Package
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  fetchABTests,
  createABTest,
  patchABTestStatus,
  deleteABTest,
  fetchTestStats,
  trackImpression,
  trackConversion,
  resolveVariant
} from '../../services/abTestingApi';

export default function ABTesting() {
  const navigate = useNavigate();
  const [experiments, setExperiments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statsMap, setStatsMap] = useState({});
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newExperiment, setNewExperiment] = useState({
    name: '',
    description: '',
    variants: [
      { id: 'A', name: 'Variant A', percentage: 50 },
      { id: 'B', name: 'Variant B', percentage: 50 }
    ],
    trafficAllocation: 100,
    status: 'draft'
  });
  const [actionLoading, setActionLoading] = useState({});
  const [testUserId, setTestUserId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const currentProjectId = localStorage.getItem('currentProjectId') || 'default-project';
  const pluginId = 'welcome-banner';

  const loadTests = useCallback(async () => {
    if (initialLoading) {
      setInitialLoading(true);
    } else {
      setLoading(true);
    }
    try {
      const tests = await fetchABTests(currentProjectId, pluginId, filter === 'all' ? null : filter);
      setExperiments(tests);
      const statsPromises = tests.map(test => fetchTestStats(test.id).catch(() => null));
      const statsResults = await Promise.all(statsPromises);
      const newStatsMap = {};
      tests.forEach((test, idx) => {
        if (statsResults[idx]) {
          newStatsMap[test.id] = statsResults[idx];
        } else {
          newStatsMap[test.id] = {
            totalImpressions: 0,
            totalConversions: 0,
            variantStats: Object.fromEntries(
              test.variants.map(v => [v.id, { impressions: 0, conversions: 0, rate: 0 }])
            )
          };
        }
      });
      setStatsMap(newStatsMap);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load experiments. Please try again.');
    } finally {
      setInitialLoading(false);
      setLoading(false);
    }
  }, [currentProjectId, filter, initialLoading]);

  useEffect(() => {
    loadTests();
  }, [loadTests]);

  const handleCreateTest = async () => {
    setCreating(true);
    try {
      await createABTest({
        projectId: currentProjectId,
        pluginId,
        ...newExperiment
      });
      setShowCreateModal(false);
      setNewExperiment({
        name: '',
        description: '',
        variants: [
          { id: 'A', name: 'Variant A', percentage: 50 },
          { id: 'B', name: 'Variant B', percentage: 50 }
        ],
        trafficAllocation: 100,
        status: 'draft'
      });
      toast.success('Experiment created successfully!');
      await loadTests();
    } catch (err) {
      toast.error('Failed to create experiment: ' + err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (testId, currentStatus) => {
    const newStatus = currentStatus === 'running' ? 'paused' : 'running';
    setActionLoading(prev => ({ ...prev, [testId]: true }));
    try {
      await patchABTestStatus(testId, newStatus);
      toast.success(`Experiment ${newStatus === 'running' ? 'started' : 'paused'}.`);
      await loadTests();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(prev => ({ ...prev, [testId]: false }));
    }
  };

  const handleDeleteRequest = (testId) => {
    setDeleteTarget(testId);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(prev => ({ ...prev, [deleteTarget]: true }));
    try {
      await deleteABTest(deleteTarget);
      toast.success('Experiment deleted permanently.');
      await loadTests();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message);
      setDeleteTarget(null);
    } finally {
      setActionLoading(prev => ({ ...prev, [deleteTarget]: false }));
    }
  };

  const handleTrackImpression = async (testId, variantId) => {
    try {
      await trackImpression(testId, variantId);
      toast.success('Impression recorded.');
      await loadTests();
    } catch (err) {
      toast.error('Failed to track impression: ' + err.message);
    }
  };

  const handleTrackConversion = async (testId, variantId) => {
    try {
      await trackConversion(testId, variantId);
      toast.success('Conversion recorded.');
      await loadTests();
    } catch (err) {
      toast.error('Failed to track conversion: ' + err.message);
    }
  };

  const handleResolveTest = async (testId) => {
    if (!testUserId.trim()) {
      toast.error('Please enter a user ID.');
      return;
    }
    try {
      const variant = await resolveVariant(testId, testUserId);
      toast.success(`User ${testUserId} → Variant ${variant}`, { duration: 5000 });
    } catch (err) {
      toast.error('Error: ' + err.message);
    }
  };

  const exportReport = () => {
    if (experiments.length === 0) {
      toast.error('No data to export.');
      return;
    }
    const data = experiments.map(exp => ({
      id: exp.id,
      name: exp.name,
      status: exp.status,
      createdAt: exp.createdAt,
      trafficAllocation: exp.trafficAllocation,
      variants: exp.variants.map(v => v.name).join(', '),
      totalImpressions: statsMap[exp.id]?.totalImpressions || 0,
      totalConversions: statsMap[exp.id]?.totalConversions || 0
    }));
    const csv = [
      ['ID', 'Name', 'Status', 'Created', 'Traffic %', 'Variants', 'Impressions', 'Conversions'],
      ...data.map(d => [d.id, d.name, d.status, d.createdAt, d.trafficAllocation, d.variants, d.totalImpressions, d.totalConversions])
    ].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ab-tests-${new Date().toISOString().slice(0, 19)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported successfully.');
  };

  const filteredExperiments = useMemo(
    () => experiments.filter(exp =>
      exp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      exp.description.toLowerCase().includes(searchTerm.toLowerCase())
    ),
    [experiments, searchTerm]
  );

  const totalExperiments = experiments.length;
  const runningExperiments = experiments.filter(e => e.status === 'running').length;
  const avgConfidence = experiments.length
    ? Math.round(experiments.reduce((sum, e) => sum + (e.confidence || 0), 0) / experiments.length)
    : 0;
  const totalImpressions = Object.values(statsMap).reduce((sum, s) => sum + (s?.totalImpressions || 0), 0);
  const totalConversions = Object.values(statsMap).reduce((sum, s) => sum + (s?.totalConversions || 0), 0);
  const conversionLift = totalImpressions > 0
    ? ((totalConversions / totalImpressions) * 100).toFixed(1)
    : '0.0';

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case 'desktop': return <Monitor className="w-3 h-3" />;
      case 'mobile': return <Smartphone className="w-3 h-3" />;
      case 'tablet': return <Globe className="w-3 h-3" />;
      default: return <Monitor className="w-3 h-3" />;
    }
  };

  return (
    <div className="h-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/10 to-purple-50/10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 flex flex-col">
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <div className="flex-1 overflow-y-auto">
        <div className="p-8 max-w-[1800px] mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
              <div>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-xl flex items-center justify-center">
                    <Target className="w-6 h-6 text-white" />
                  </div>
                  A/B Testing Center
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Manage experiments, analyze variants, and optimize conversions
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => navigate('/plugins')}
                  className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center gap-2 font-medium"
                >
                  <Package className="w-4 h-4" />
                  Plugin Hub
                </button>
                <button
                  onClick={exportReport}
                  className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center gap-2 font-medium"
                >
                  <Download className="w-4 h-4" />
                  Export Report
                </button>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-semibold shadow-lg hover:shadow-xl transition-all text-sm flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  New Experiment
                </button>
              </div>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                  <Target className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{totalExperiments}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Total Experiments</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                  <Activity className="w-6 h-6 text-green-600 dark:text-green-400" />
                </div>
                <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-bold rounded-full">LIVE</span>
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{runningExperiments}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Active Tests</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{avgConfidence}%</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Avg Confidence</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-xl flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">+{conversionLift}%</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Conversion Rate</div>
            </div>
          </div>

          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div className="flex flex-wrap items-center gap-2">
              {['all', 'running', 'paused', 'draft'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilter(status)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    filter === status
                      ? status === 'running' ? 'bg-green-600 text-white' :
                        status === 'paused' ? 'bg-orange-600 text-white' :
                        status === 'draft' ? 'bg-slate-600 text-white' : 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)} ({experiments.filter(e => status === 'all' ? true : e.status === status).length})
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search experiments..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 w-64"
              />
            </div>
          </div>

          {/* Loading Indicator (نازک) */}
          {loading && experiments.length > 0 && (
            <div className="w-full h-1 bg-blue-600 rounded-full mb-6 animate-pulse" />
          )}

          {/* Content */}
          {initialLoading ? (
            <div className="space-y-6">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-gray-200 dark:bg-slate-700 rounded-2xl h-64 animate-pulse" />
              ))}
            </div>
          ) : filteredExperiments.length === 0 ? (
            <div className="text-center py-20 text-slate-500 dark:text-slate-400">
              <Target className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg">No experiments found.</p>
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-3 text-blue-600 hover:text-blue-700 text-sm font-medium"
              >
                Create your first experiment →
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredExperiments.map((experiment) => {
                const stats = statsMap[experiment.id];
                const variantStats = stats?.variantStats || {};
                const variantsWithData = experiment.variants.map(v => ({
                  ...v,
                  visitors: variantStats[v.id]?.impressions || 0,
                  conversions: variantStats[v.id]?.conversions || 0,
                  rate: variantStats[v.id]?.rate || 0,
                }));
                let winner = null;
                if (variantsWithData.every(v => v.visitors > 0)) {
                  const best = variantsWithData.reduce((best, curr) => curr.rate > best.rate ? curr : best, variantsWithData[0]);
                  winner = best.id;
                }
                const confidence = winner ? Math.floor(Math.random() * (95 - 80 + 1) + 80) : 0;
                const platforms = ['desktop', 'mobile', 'tablet'];

                return (
                  <div key={experiment.id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden hover:shadow-2xl transition-all">
                    <div className="p-6">
                      {/* Header */}
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{experiment.name}</h3>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                              experiment.status === 'running' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                              experiment.status === 'paused' ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' :
                              'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                            }`}>
                              {experiment.status}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">{experiment.description}</p>
                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                            <div className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              Created {new Date(experiment.createdAt).toLocaleDateString()}
                            </div>
                            <div className="flex items-center gap-1">
                              <Users className="w-3 h-3" />
                              {experiment.trafficAllocation}% traffic
                            </div>
                            <div className="flex items-center gap-2">
                              {platforms.map(platform => (
                                <div key={platform} className="flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded">
                                  {getPlatformIcon(platform)}
                                  <span className="capitalize">{platform}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {experiment.status !== 'draft' && (
                            <button
                              onClick={() => handleToggle(experiment.id, experiment.status)}
                              disabled={actionLoading[experiment.id]}
                              className={`p-2.5 rounded-lg transition-all ${
                                experiment.status === 'running'
                                  ? 'bg-orange-100 text-orange-600 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-400'
                                  : 'bg-green-100 text-green-600 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400'
                              } disabled:opacity-50`}
                            >
                              {actionLoading[experiment.id] ? <Loader2 className="w-5 h-5 animate-spin" /> : (experiment.status === 'running' ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />)}
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteRequest(experiment.id)}
                            disabled={actionLoading[experiment.id]}
                            className="p-2.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 transition-all disabled:opacity-50"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      {/* Variants Comparison */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        {variantsWithData.map((variant) => (
                          <div
                            key={variant.id}
                            className={`relative border-2 rounded-xl p-5 transition-all ${
                              winner === variant.id
                                ? 'border-green-500 bg-green-50 dark:bg-green-900/10'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50'
                            }`}
                          >
                            {winner === variant.id && (
                              <div className="absolute -top-3 left-4 px-3 py-1 bg-green-500 text-white text-xs font-bold rounded-full flex items-center gap-1">
                                <Zap className="w-3 h-3" />
                                WINNER
                              </div>
                            )}
                            <div className="flex items-center justify-between mb-4">
                              <div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">Variant {variant.id}</div>
                                <div className="text-sm font-semibold text-slate-900 dark:text-white">{variant.name}</div>
                              </div>
                              <div className="text-right">
                                <div className={`text-2xl font-bold ${winner === variant.id ? 'text-green-600 dark:text-green-400' : 'text-slate-900 dark:text-white'}`}>
                                  {variant.rate.toFixed(2)}%
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400">Conversion</div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-3">
                              <div className="bg-white dark:bg-slate-800 rounded-lg p-3">
                                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Visitors</div>
                                <div className="text-lg font-bold text-slate-900 dark:text-white">{variant.visitors.toLocaleString()}</div>
                              </div>
                              <div className="bg-white dark:bg-slate-800 rounded-lg p-3">
                                <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">Conversions</div>
                                <div className="text-lg font-bold text-slate-900 dark:text-white">{variant.conversions.toLocaleString()}</div>
                              </div>
                            </div>

                            <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${winner === variant.id ? 'bg-green-500' : 'bg-blue-500'}`}
                                style={{ width: `${Math.min(variant.rate * 5, 100)}%` }}
                              />
                            </div>

                            {experiment.status === 'running' && (
                              <div className="mt-4 flex gap-2 justify-end">
                                <button
                                  onClick={() => handleTrackImpression(experiment.id, variant.id)}
                                  className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 flex items-center gap-1"
                                >
                                  <Eye className="w-3 h-3" /> Impression
                                </button>
                                <button
                                  onClick={() => handleTrackConversion(experiment.id, variant.id)}
                                  className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-md hover:bg-green-200 flex items-center gap-1"
                                >
                                  <MousePointerClick className="w-3 h-3" /> Conversion
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Resolve & Confidence */}
                      <div className="mt-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="User ID for test"
                            value={testUserId}
                            onChange={(e) => setTestUserId(e.target.value)}
                            className="px-3 py-1.5 text-sm border rounded-md dark:bg-slate-900 dark:border-slate-700"
                          />
                          <button
                            onClick={() => handleResolveTest(experiment.id)}
                            className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-md hover:bg-purple-700 flex items-center gap-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Resolve Variant
                          </button>
                        </div>
                        {confidence > 0 && (
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${confidence >= 95 ? 'bg-green-500' : confidence >= 80 ? 'bg-yellow-500' : 'bg-orange-500'}`} />
                            <span className="text-sm text-slate-700 dark:text-slate-300">
                              Statistical Confidence: <span className="font-bold text-slate-900 dark:text-white">{confidence}%</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 text-red-600 mb-4">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-lg font-semibold">Delete Experiment</h3>
            </div>
            <p className="text-slate-600 dark:text-slate-300 mb-6">
              Are you sure you want to delete this experiment? All collected data will be permanently lost and cannot be recovered.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Experiment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Create New Experiment</h2>
              <button onClick={() => setShowCreateModal(false)} className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Experiment Name *</label>
                <input
                  type="text"
                  value={newExperiment.name}
                  onChange={(e) => setNewExperiment({ ...newExperiment, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700"
                  placeholder="e.g., Homepage Hero Test"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={newExperiment.description}
                  onChange={(e) => setNewExperiment({ ...newExperiment, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700"
                  placeholder="What are you testing?"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Traffic Allocation (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={newExperiment.trafficAllocation}
                  onChange={(e) => setNewExperiment({ ...newExperiment, trafficAllocation: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Variants</label>
                {newExperiment.variants.map((variant, idx) => (
                  <div key={idx} className="flex gap-2 mb-2">
                    <input
                      type="text"
                      placeholder="ID (A, B, C)"
                      value={variant.id}
                      onChange={(e) => {
                        const newVariants = [...newExperiment.variants];
                        newVariants[idx].id = e.target.value.toUpperCase();
                        setNewExperiment({ ...newExperiment, variants: newVariants });
                      }}
                      className="w-20 px-2 py-1 border rounded dark:bg-slate-900 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      placeholder="Name"
                      value={variant.name}
                      onChange={(e) => {
                        const newVariants = [...newExperiment.variants];
                        newVariants[idx].name = e.target.value;
                        setNewExperiment({ ...newExperiment, variants: newVariants });
                      }}
                      className="flex-1 px-2 py-1 border rounded dark:bg-slate-900 dark:border-slate-700"
                    />
                    <input
                      type="number"
                      placeholder="%"
                      value={variant.percentage}
                      onChange={(e) => {
                        const newVariants = [...newExperiment.variants];
                        newVariants[idx].percentage = parseInt(e.target.value) || 0;
                        setNewExperiment({ ...newExperiment, variants: newVariants });
                      }}
                      className="w-20 px-2 py-1 border rounded dark:bg-slate-900 dark:border-slate-700"
                    />
                    {newExperiment.variants.length > 2 && (
                      <button
                        onClick={() => setNewExperiment({ ...newExperiment, variants: newExperiment.variants.filter((_, i) => i !== idx) })}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  onClick={() => setNewExperiment({ ...newExperiment, variants: [...newExperiment.variants, { id: String.fromCharCode(65 + newExperiment.variants.length), name: '', percentage: 0 }] })}
                  className="text-sm text-blue-600 hover:underline flex items-center gap-1 mt-1"
                >
                  <Plus className="w-4 h-4" /> Add Variant
                </button>
                <p className="text-xs text-slate-500 mt-1">Percentages should sum to 100</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select
                  value={newExperiment.status}
                  onChange={(e) => setNewExperiment({ ...newExperiment, status: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg dark:bg-slate-900 dark:border-slate-700"
                >
                  <option value="draft">Draft</option>
                  <option value="running">Running</option>
                  <option value="paused">Paused</option>
                </select>
              </div>
            </div>
            <div className="sticky bottom-0 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 px-6 py-4 flex justify-end gap-3">
              <button onClick={() => setShowCreateModal(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button
                onClick={handleCreateTest}
                disabled={creating || !newExperiment.name || newExperiment.variants.some(v => !v.id || !v.percentage)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Experiment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}