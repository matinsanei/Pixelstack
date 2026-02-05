import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3, TrendingUp, Activity, Calendar, GitBranch, CheckSquare,
  Settings, Zap, Clock, Users, Bell, Download, Upload, RefreshCw,
  AlertCircle, CheckCircle2, XCircle, Play, Pause, Eye, EyeOff,
  Key, Shield, Database, Server, LineChart, PieChart, Target,
  Workflow, List, Grid, Package, Layers, Code2, ArrowUpRight,
  Cpu, HardDrive, Signal, Globe, Rocket, Star, Box, FileCode
} from 'lucide-react';

const ProjectDashboard = () => {
  const navigate = useNavigate();

  // System metrics with real-time data from API
  const [metrics, setMetrics] = useState({
    cpu: 42.3,
    memory: 58.7,
    network: 124.5,
    requests: 8234521,
    latency: 187,
    uptime: 99.97,
    errors: 23,
    activeUsers: 3421,
    status: 'OPTIMAL'
  });

  const [loading, setLoading] = useState(true);

  // Fetch real metrics from API
  useEffect(() => {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3100';
    
    const fetchMetrics = async () => {
      try {
        const response = await fetch(`${apiUrl}/api/dashboard/metrics`);
        const result = await response.json();
        
        if (result.success) {
          const data = result.data;
          setMetrics({
            cpu: data.cpu,
            memory: data.memory,
            network: 124.5, // Keep simulated for now
            requests: data.requests.total,
            latency: data.latency,
            uptime: data.uptime,
            errors: data.requests.error,
            activeUsers: 3421, // Keep simulated for now
            status: data.status,
            requestsPerMinute: data.requests.requestsPerMinute,
            successRate: data.requests.successRate
          });
        }
        setLoading(false);
      } catch (error) {
        console.error('Failed to fetch metrics:', error);
        setLoading(false);
      }
    };

    fetchMetrics();
    
    // Refresh metrics every 5 seconds
    const interval = setInterval(fetchMetrics, 5000);
    
    return () => clearInterval(interval);
  }, []);

  const [quickActions] = useState([
    { icon: Rocket, label: 'Deploy to Production', color: 'from-blue-600 to-blue-700', action: '/deploy' },
    { icon: Target, label: 'A/B Testing', color: 'from-purple-600 to-purple-700', action: '/ab-testing' },
    { icon: Package, label: 'Plugin Marketplace', color: 'from-orange-600 to-orange-700', action: '/plugins' },
    { icon: FileCode, label: 'Component Library', color: 'from-green-600 to-green-700', action: '/components' },
  ]);

  const [recentActivity] = useState([
    { id: 1, type: 'deploy', title: 'Production deployment completed', time: '2 min ago', status: 'success' },
    { id: 2, type: 'test', title: 'A/B Test "Homepage Hero" winning', time: '15 min ago', status: 'info' },
    { id: 3, type: 'error', title: '3 new errors detected in API', time: '1 hour ago', status: 'warning' },
    { id: 4, type: 'plugin', title: 'New plugin installed: Analytics Pro', time: '2 hours ago', status: 'success' },
  ]);

  const [projects] = useState([
    { id: 1, name: 'E-Commerce', components: 156, lastDeploy: '2 hours ago', status: 'healthy' },
    { id: 2, name: 'Admin Panel', components: 89, lastDeploy: '1 day ago', status: 'healthy' },
    { id: 3, name: 'Marketing Site', components: 42, lastDeploy: '3 hours ago', status: 'warning' },
  ]);

  return (
    <div className="h-full overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/20 to-indigo-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-900">
      <div className="h-full overflow-y-auto">
        <div className="p-8 max-w-[1800px] mx-auto">
          {/* Enterprise Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="flex items-center gap-4 mb-3">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-2xl">
                    <Layers className="w-8 h-8 text-white" />
                  </div>
                  <div>
                    <h1 className="text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
                      PixelStack Enterprise
                    </h1>
                    <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
                      Plugin-Driven Development Environment • v3.2.1
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="px-5 py-3 bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold hover:shadow-lg transition-all flex items-center gap-2">
                  <Bell className="w-4 h-4" />
                  3 Alerts
                </button>
                <button
                  onClick={() => navigate('/settings')}
                  className="px-5 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-xl font-bold shadow-xl hover:shadow-2xl transition-all text-sm flex items-center gap-2"
                >
                  <Settings className="w-4 h-4" />
                  Settings
                </button>
              </div>
            </div>

            {/* Enterprise Stats Grid - More Sophisticated */}
            <div className="grid grid-cols-6 gap-4">
              <div className="col-span-2 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-6 text-white shadow-2xl hover:shadow-3xl transition-all transform hover:-translate-y-1">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="text-sm font-medium opacity-90 mb-2">Total Requests (24h)</div>
                    <div className="text-4xl font-bold tracking-tight">{(metrics.requests / 1000000).toFixed(2)}M</div>
                    <div className="text-xs opacity-75 mt-2 flex items-center gap-1">
                      <ArrowUpRight className="w-3 h-3" />
                      +18.3% from yesterday
                    </div>
                  </div>
                  <div className="w-14 h-14 bg-white/20 backdrop-blur rounded-xl flex items-center justify-center">
                    <Activity className="w-7 h-7" />
                  </div>
                </div>
                <div className="h-16 flex items-end gap-1">
                  {[65, 72, 58, 82, 71, 88, 76, 95, 84, 91, 87, 100].map((h, i) => (
                    <div key={i} className="flex-1 bg-white/30 rounded-t" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-xl flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6 text-green-600 dark:text-green-400" />
                  </div>
                  <span className="text-xs font-bold text-green-600 dark:text-green-400">{metrics.status}</span>
                </div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{metrics.uptime}%</div>
                <div className="text-sm text-slate-600 dark:text-slate-400">System Uptime</div>
                {loading && <div className="text-xs text-blue-500 mt-1">Updating...</div>}
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex items-center justify-center">
                    <Cpu className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="text-xs font-bold text-purple-600 dark:text-purple-400">CPU</div>
                </div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{metrics.cpu}%</div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden mt-2">
                  <div className="h-full bg-gradient-to-r from-purple-500 to-blue-500 rounded-full" style={{ width: `${metrics.cpu}%` }} />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-xl flex items-center justify-center">
                    <HardDrive className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="text-xs font-bold text-orange-600 dark:text-orange-400">MEM</div>
                </div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{metrics.memory}%</div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden mt-2">
                  <div className="h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full" style={{ width: `${metrics.memory}%` }} />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                    <Zap className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="text-xs font-bold text-blue-600 dark:text-blue-400">SPEED</div>
                </div>
                <div className="text-3xl font-bold text-slate-900 dark:text-white mb-1">{metrics.latency}ms</div>
                <div className="text-sm text-slate-600 dark:text-slate-400">Avg Latency</div>
              </div>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-12 gap-6">
            {/* Left Column */}
            <div className="col-span-8 space-y-6">
              {/* Quick Actions */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Quick Actions</h2>
                <div className="grid grid-cols-4 gap-4">
                  {quickActions.map((action, i) => (
                    <button
                      key={i}
                      onClick={() => navigate(action.action)}
                      className={`group relative overflow-hidden bg-gradient-to-br ${action.color} rounded-xl p-6 text-white hover:shadow-2xl transition-all transform hover:scale-105`}
                    >
                      <action.icon className="w-8 h-8 mb-3 group-hover:scale-110 transition-transform" />
                      <div className="text-sm font-semibold leading-tight">{action.label}</div>
                      <div className="absolute top-0 right-0 w-20 h-20 bg-white/10 rounded-full -mr-10 -mt-10" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Projects */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">Active Projects</h2>
                  <button className="text-sm text-blue-600 dark:text-blue-400 font-semibold hover:underline">View All →</button>
                </div>
                <div className="space-y-4">
                  {projects.map(project => (
                    <div
                      key={project.id}
                      className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700 hover:shadow-lg transition-all group cursor-pointer"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-lg">
                          {project.name[0]}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {project.name}
                          </div>
                          <div className="text-sm text-slate-600 dark:text-slate-400">
                            {project.components} components • Last deploy: {project.lastDeploy}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`px-3 py-1.5 rounded-full text-xs font-bold ${project.status === 'healthy' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                            'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                          }`}>
                          {project.status}
                        </span>
                        <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 transition-colors" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Performance Analytics */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-6">Performance Analytics</h2>
                <div className="h-64 bg-gradient-to-b from-blue-50 to-transparent dark:from-blue-900/20 rounded-xl border border-slate-200 dark:border-slate-700 p-6 flex items-end justify-around gap-2">
                  {[45, 62, 58, 71, 65, 78, 82, 75, 68, 72, 80, 85, 92, 87, 95, 88, 91, 86, 93, 97].map((height, i) => (
                    <div key={i} className="flex-1 group cursor-pointer">
                      <div
                        className="w-full bg-gradient-to-t from-blue-600 to-purple-600 rounded-t-lg hover:from-blue-500 hover:to-purple-500 transition-all"
                        style={{ height: `${height}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-4 mt-6">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                      {metrics.successRate ? metrics.successRate.toFixed(1) : '92.0'}%
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Success Rate</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                      {metrics.latency ? (metrics.latency / 1000).toFixed(2) : '1.2'}s
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Avg Load Time</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                      {metrics.activeUsers ? (metrics.activeUsers / 1000).toFixed(1) : '3.4'}K
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">Active Users</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-slate-900 dark:text-white">
                      {metrics.errors || 23}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">API Errors</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Sidebar */}
            <div className="col-span-4 space-y-6">
              {/* System Status */}
              <div className="bg-gradient-to-br from-green-600 to-emerald-700 rounded-2xl p-6 text-white shadow-2xl">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-3 h-3 bg-white rounded-full animate-pulse" />
                  <span className="text-sm font-bold uppercase tracking-wide">All Systems Operational</span>
                </div>
                <div className="text-3xl font-bold mb-2">100%</div>
                <div className="text-sm opacity-90">Everything is running smoothly</div>
              </div>

              {/* Recent Activity */}
              <div className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 hover:shadow-2xl transition-all">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Request Statistics</h2>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-900/20 dark:to-blue-800/20 rounded-lg border border-blue-200 dark:border-blue-700">
                    <div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mb-1">Total Requests</div>
                      <div className="text-2xl font-bold text-slate-900 dark:text-white">
                        {metrics.requests ? (metrics.requests / 1000).toFixed(1) + 'K' : '0'}
                      </div>
                    </div>
                    <Activity className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-700">
                      <div className="text-xs text-slate-600 dark:text-slate-400 mb-1">Success</div>
                      <div className="text-lg font-bold text-green-600 dark:text-green-400">
                        {metrics.successRate ? metrics.successRate.toFixed(1) + '%' : '100%'}
                      </div>
                    </div>
                    
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-700">
                      <div className="text-xs text-slate-600 dark:text-slate-400 mb-1">Errors</div>
                      <div className="text-lg font-bold text-red-600 dark:text-red-400">
                        {metrics.errors || 0}
                      </div>
                    </div>
                  </div>

                  <div className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-700">
                    <div className="text-xs text-slate-600 dark:text-slate-400 mb-1">Requests/Minute</div>
                    <div className="text-lg font-bold text-purple-600 dark:text-purple-400">
                      {metrics.requestsPerMinute || 0}
                    </div>
                  </div>
                </div>
                
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">Recent Activity</h3>
                  <div className="space-y-2">
                    {recentActivity.slice(0, 3).map(activity => (
                      <div key={activity.id} className="flex items-start gap-2 p-2 bg-slate-50 dark:bg-slate-900/50 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-all">
                        <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${activity.status === 'success' ? 'bg-green-500' :
                            activity.status === 'warning' ? 'bg-yellow-500' : 'bg-blue-500'
                          }`} />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium text-slate-900 dark:text-white truncate">
                            {activity.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{activity.time}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Plugin Marketplace CTA */}
              <div className="bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-600 rounded-2xl p-6 text-white shadow-2xl overflow-hidden relative">
                <div className="relative z-10">
                  <Package className="w-10 h-10 mb-4" />
                  <h3 className="text-xl font-bold mb-2">Unlock More Power</h3>
                  <p className="text-sm opacity-90 mb-4">
                    Browse 100+ plugins to extend your development environment
                  </p>
                  <button className="w-full px-4 py-3 bg-white text-blue-600 rounded-xl font-bold hover:bg-blue-50 transition-all flex items-center justify-center gap-2">
                    Browse Marketplace
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
                <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-white/10 rounded-full -ml-16 -mb-16" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectDashboard;
