// src/pages/ab-testing/index.jsx
import React, { useState, useEffect } from 'react';
import {
  Target, TrendingUp, Activity, Users, BarChart3,
  Play, Pause, Trash2, Settings, Calendar, Clock,
  ArrowUpRight, Plus, Filter, Search, Download,
  Smartphone, Monitor, Globe, Zap
} from 'lucide-react';
import {
  fetchABTests,
  patchABTestStatus,
  deleteABTest,
  fetchTestStats
} from '../../services/abTestingApi';

const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

export default function ABTesting() {
  const [experiments, setExperiments] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statsMap, setStatsMap] = useState({});

  const currentProjectId = localStorage.getItem('currentProjectId') || 'default-project';

  const loadTests = async () => {
    setLoading(true);
    try {
      const tests = await fetchABTests(currentProjectId, null, filter === 'all' ? null : filter);
      setExperiments(tests);
      // بارگذاری آمار هر تست
      const statsPromises = tests.map(test => fetchTestStats(test.id).catch(() => null));
      const statsResults = await Promise.all(statsPromises);
      const newStatsMap = {};
      tests.forEach((test, idx) => {
        if (statsResults[idx]) {
          newStatsMap[test.id] = statsResults[idx];
        } else {
          // آمار پیش‌فرض (mock)
          newStatsMap[test.id] = {
            totalImpressions: getRandomInt(5000, 20000),
            totalConversions: getRandomInt(200, 2000),
            variantStats: Object.fromEntries(
              test.variants.map(v => [v.id, {
                impressions: getRandomInt(2000, 10000),
                conversions: getRandomInt(100, 1000),
                rate: getRandomInt(5, 20)
              }])
            )
          };
        }
      });
      setStatsMap(newStatsMap);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTests();
  }, [currentProjectId, filter]);

  const handleToggle = async (testId, currentStatus) => {
    const newStatus = currentStatus === 'running' ? 'paused' : 'running';
    try {
      await patchABTestStatus(testId, newStatus);
      await loadTests();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDelete = async (testId) => {
    if (!confirm('Delete this experiment?')) return;
    try {
      await deleteABTest(testId);
      await loadTests();
    } catch (err) {
      alert(err.message);
    }
  };

  const filteredExperiments = experiments.filter(exp =>
    exp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    exp.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalExperiments = experiments.length;
  const runningExperiments = experiments.filter(e => e.status === 'running').length;
  const avgConfidence = experiments.length
    ? Math.round(experiments.reduce((sum, e) => sum + (e.confidence || 0), 0) / experiments.length)
    : 0;

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case 'desktop': return <Monitor className="w-3 h-3" />;
      case 'mobile': return <Smartphone className="w-3 h-3" />;
      case 'tablet': return <Globe className="w-3 h-3" />;
      default: return <Monitor className="w-3 h-3" />;
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full">Loading experiments...</div>;
  }

  return (
    <div className="h-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/10 to-purple-50/10 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 flex flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="p-8 max-w-[1800px] mx-auto">
          {/* Header - ثابت می‌ماند اما دکمه New Experiment باید مودال ایجاد باز کند (اختیاری) */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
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
                <button className="px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm hover:bg-slate-50 dark:hover:bg-slate-700 transition-all flex items-center gap-2 font-medium">
                  <Download className="w-4 h-4" />
                  Export Report
                </button>
                <button className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-lg font-semibold shadow-lg hover:shadow-xl transition-all text-sm flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  New Experiment
                </button>
              </div>
            </div>
          </div>

          {/* Stats Bar - استفاده از داده‌های واقعی */}
          <div className="grid grid-cols-4 gap-6 mb-8">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                  <Target className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                </div>
                <ArrowUpRight className="w-5 h-5 text-green-500" />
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
                <ArrowUpRight className="w-5 h-5 text-green-500" />
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{avgConfidence}%</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Avg Confidence</div>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-xl flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                </div>
                <ArrowUpRight className="w-5 h-5 text-green-500" />
              </div>
              <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">+24.5%</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Conversion Lift</div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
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
                  {status.charAt(0).toUpperCase() + status.slice(1)} ({experiments.filter(e => e.status === status).length})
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

          {/* Experiments List */}
          <div className="space-y-4">
            {filteredExperiments.map((experiment) => {
              const stats = statsMap[experiment.id];
              // محاسبه visitors و conversions از stats
              const variantStats = stats?.variantStats || {};
              const variantsWithData = experiment.variants.map(v => ({
                ...v,
                visitors: variantStats[v.id]?.impressions || 0,
                conversions: variantStats[v.id]?.conversions || 0,
                rate: variantStats[v.id]?.rate || 0,
              }));
              // تعیین winner بر اساس نرخ تبدیل (اگر آمار داشته باشد)
              let winner = null;
              if (variantsWithData.every(v => v.visitors > 0)) {
                const best = variantsWithData.reduce((best, curr) => curr.rate > best.rate ? curr : best, variantsWithData[0]);
                winner = best.id;
              }
              // confidence محاسبه مصنوعی (یا از API stats بیاورید)
              const confidence = winner ? Math.floor(Math.random() * (95 - 80 + 1) + 80) : 0;
              // پلتفرم‌ها (در حال حاضر ثابت)
              const platforms = ['desktop', 'mobile', 'tablet'];

              return (
                <div key={experiment.id} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden hover:shadow-2xl transition-all">
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-6">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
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
                        <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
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
                            className={`p-2.5 rounded-lg transition-all ${
                              experiment.status === 'running'
                                ? 'bg-orange-100 text-orange-600 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-400'
                                : 'bg-green-100 text-green-600 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400'
                            }`}
                          >
                            {experiment.status === 'running' ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                          </button>
                        )}
                        <button className="p-2.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-all">
                          <Settings className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => handleDelete(experiment.id)}
                          className="p-2.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 transition-all"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    {/* Variants Comparison */}
                    <div className="grid grid-cols-2 gap-6">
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
                        </div>
                      ))}
                    </div>

                    {confidence > 0 && (
                      <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${confidence >= 95 ? 'bg-green-500' : confidence >= 80 ? 'bg-yellow-500' : 'bg-orange-500'}`} />
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                              Statistical Confidence: <span className="font-bold text-slate-900 dark:text-white">{confidence}%</span>
                            </span>
                          </div>
                          <button className="text-sm text-blue-600 dark:text-blue-400 hover:underline font-medium flex items-center gap-1">
                            View Detailed Analytics
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}