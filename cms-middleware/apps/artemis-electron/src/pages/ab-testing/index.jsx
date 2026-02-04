import React, { useState } from 'react';
import {
    Target, TrendingUp, Activity, Users, BarChart3, PieChart,
    Play, Pause, Trash2, Copy, Settings, Calendar, Clock,
    ChevronDown, ChevronUp, ArrowUpRight, ArrowDownRight,
    AlertCircle, CheckCircle2, Plus, Filter, Search, Download,
    Eye, Code, Smartphone, Monitor, Globe, Zap, RefreshCw
} from 'lucide-react';

const ABTesting = () => {
    const [experiments, setExperiments] = useState([
        {
            id: 1,
            name: 'Homepage Hero Section',
            description: 'Testing new hero design with video background vs static image',
            status: 'running',
            created: '2026-01-28',
            traffic: 45,
            variants: [
                { id: 'A', name: 'Control - Static Image', visitors: 15234, conversions: 1876, rate: 12.31 },
                { id: 'B', name: 'Video Background', visitors: 15891, conversions: 2203, rate: 13.87 }
            ],
            winner: 'B',
            confidence: 96,
            platforms: ['desktop', 'mobile', 'tablet']
        },
        {
            id: 2,
            name: 'Pricing Page CTA',
            description: 'Button color and text variations',
            status: 'running',
            created: '2026-01-25',
            traffic: 30,
            variants: [
                { id: 'A', name: 'Blue - "Get Started"', visitors: 8234, conversions: 987, rate: 11.99 },
                { id: 'B', name: 'Green - "Start Free Trial"', visitors: 8456, conversions: 1123, rate: 13.28 }
            ],
            winner: 'B',
            confidence: 89,
            platforms: ['desktop', 'mobile']
        },
        {
            id: 3,
            name: 'Signup Flow Optimization',
            description: 'Single page vs multi-step signup process',
            status: 'paused',
            created: '2026-01-20',
            traffic: 50,
            variants: [
                { id: 'A', name: 'Single Page Form', visitors: 5678, conversions: 456, rate: 8.03 },
                { id: 'B', name: 'Multi-Step (3 steps)', visitors: 5891, conversions: 623, rate: 10.57 }
            ],
            winner: 'B',
            confidence: 92,
            platforms: ['desktop', 'mobile', 'tablet']
        },
        {
            id: 4,
            name: 'Product Card Layout',
            description: 'Horizontal vs vertical product card design',
            status: 'draft',
            created: '2026-02-01',
            traffic: 0,
            variants: [
                { id: 'A', name: 'Horizontal Layout', visitors: 0, conversions: 0, rate: 0 },
                { id: 'B', name: 'Vertical Layout', visitors: 0, conversions: 0, rate: 0 }
            ],
            winner: null,
            confidence: 0,
            platforms: ['desktop', 'mobile']
        }
    ]);

    const [selectedExperiment, setSelectedExperiment] = useState(null);
    const [filter, setFilter] = useState('all');

    const toggleExperiment = (id) => {
        setExperiments(experiments.map(exp => {
            if (exp.id === id) {
                return {
                    ...exp,
                    status: exp.status === 'running' ? 'paused' : exp.status === 'paused' ? 'running' : exp.status
                };
            }
            return exp;
        }));
    };

    const filteredExperiments = experiments.filter(exp => {
        if (filter === 'all') return true;
        return exp.status === filter;
    });

    const totalExperiments = experiments.length;
    const runningExperiments = experiments.filter(e => e.status === 'running').length;
    const avgConfidence = Math.round(
        experiments.filter(e => e.confidence > 0).reduce((sum, e) => sum + e.confidence, 0) /
        experiments.filter(e => e.confidence > 0).length
    );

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
            <div className="flex-1 overflow-y-auto">
                <div className="p-8 max-w-[1800px] mx-auto">
                    {/* Header */}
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

                    {/* Stats Bar */}
                    <div className="grid grid-cols-4 gap-6 mb-8">
                        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl transition-all group">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Target className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                                </div>
                                <ArrowUpRight className="w-5 h-5 text-green-500" />
                            </div>
                            <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{totalExperiments}</div>
                            <div className="text-sm text-slate-600 dark:text-slate-400">Total Experiments</div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl transition-all group">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Activity className="w-6 h-6 text-green-600 dark:text-green-400" />
                                </div>
                                <span className="px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-bold rounded-full">LIVE</span>
                            </div>
                            <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{runningExperiments}</div>
                            <div className="text-sm text-slate-600 dark:text-slate-400">Active Tests</div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl transition-all group">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <BarChart3 className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                                </div>
                                <ArrowUpRight className="w-5 h-5 text-green-500" />
                            </div>
                            <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{avgConfidence}%</div>
                            <div className="text-sm text-slate-600 dark:text-slate-400">Avg Confidence</div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl transition-all group">
                            <div className="flex items-center justify-between mb-4">
                                <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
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
                            <button
                                onClick={() => setFilter('all')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'all'
                                        ? 'bg-blue-600 text-white shadow-lg'
                                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                    }`}
                            >
                                All ({experiments.length})
                            </button>
                            <button
                                onClick={() => setFilter('running')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'running'
                                        ? 'bg-green-600 text-white shadow-lg'
                                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                    }`}
                            >
                                Running ({experiments.filter(e => e.status === 'running').length})
                            </button>
                            <button
                                onClick={() => setFilter('paused')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'paused'
                                        ? 'bg-orange-600 text-white shadow-lg'
                                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                    }`}
                            >
                                Paused ({experiments.filter(e => e.status === 'paused').length})
                            </button>
                            <button
                                onClick={() => setFilter('draft')}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${filter === 'draft'
                                        ? 'bg-slate-600 text-white shadow-lg'
                                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                                    }`}
                            >
                                Draft ({experiments.filter(e => e.status === 'draft').length})
                            </button>
                        </div>

                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search experiments..."
                                    className="pl-10 pr-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 w-64"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Experiments List */}
                    <div className="space-y-4">
                        {filteredExperiments.map(experiment => (
                            <div
                                key={experiment.id}
                                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden hover:shadow-2xl transition-all group"
                            >
                                <div className="p-6">
                                    {/* Header */}
                                    <div className="flex items-start justify-between mb-6">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h3 className="text-xl font-bold text-slate-900 dark:text-white">{experiment.name}</h3>
                                                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${experiment.status === 'running' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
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
                                                    Created {experiment.created}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <Users className="w-3 h-3" />
                                                    {experiment.traffic}% traffic
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {experiment.platforms.map(platform => (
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
                                                    onClick={() => toggleExperiment(experiment.id)}
                                                    className={`p-2.5 rounded-lg transition-all ${experiment.status === 'running'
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
                                            <button className="p-2.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 rounded-lg hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 transition-all">
                                                <Trash2 className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Variants Comparison */}
                                    <div className="grid grid-cols-2 gap-6">
                                        {experiment.variants.map((variant, idx) => (
                                            <div
                                                key={variant.id}
                                                className={`relative border-2 rounded-xl p-5 transition-all ${experiment.winner === variant.id
                                                        ? 'border-green-500 bg-green-50 dark:bg-green-900/10'
                                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50'
                                                    }`}
                                            >
                                                {experiment.winner === variant.id && (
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
                                                        <div className={`text-2xl font-bold ${experiment.winner === variant.id ? 'text-green-600 dark:text-green-400' : 'text-slate-900 dark:text-white'
                                                            }`}>
                                                            {variant.rate}%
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

                                                {/* Progress Bar */}
                                                <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                    <div
                                                        className={`h-full rounded-full transition-all ${experiment.winner === variant.id ? 'bg-green-500' : 'bg-blue-500'
                                                            }`}
                                                        style={{ width: `${variant.rate * 5}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Confidence Level */}
                                    {experiment.confidence > 0 && (
                                        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-3 h-3 rounded-full ${experiment.confidence >= 95 ? 'bg-green-500' : experiment.confidence >= 80 ? 'bg-yellow-500' : 'bg-orange-500'}`} />
                                                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                                        Statistical Confidence: <span className="font-bold text-slate-900 dark:text-white">{experiment.confidence}%</span>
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
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ABTesting;
