import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Settings, Layers, Cpu, HardDrive, Clock, Activity, Zap, Box } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3100';

function MetricCard({ icon: Icon, label, value, unit, color }) {
  return (
    <div className="bg-white/[0.04] border border-white/[0.08] rounded-lg p-4 sm:p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-9 h-9 rounded-md flex items-center justify-center ${color}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
        <span className="text-xs text-white/50 font-medium uppercase tracking-wider">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl sm:text-3xl font-bold text-white">{value}</span>
        {unit && <span className="text-sm text-white/40">{unit}</span>}
      </div>
    </div>
  );
}

export default function ProjectDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const res = await fetch(`${API_URL}/api/dashboard/metrics`);
        const json = await res.json();
        if (json.success) setMetrics(json.data);
      } catch (e) {
        console.error('Failed to fetch metrics:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 5000);
    return () => clearInterval(interval);
  }, []);

  const m = metrics;

  return (
    <div className="w-full min-h-screen bg-[#050505]">
      <div className="w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">{t('dashboard.title')}</h1>
            <p className="text-sm text-white/40 mt-1">{t('dashboard.subtitle')}</p>
          </div>
          <button
            onClick={() => navigate('/settings')}
            className="px-4 py-2 bg-white/[0.06] border border-white/10 rounded-lg text-sm text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors flex items-center gap-2"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">{t('nav.settings')}</span>
          </button>
        </div>

        {m && (
          <div className={`mb-6 px-4 py-3 rounded-lg border flex items-center gap-3 ${
            m.status === 'operational'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
              : 'bg-red-500/10 border-red-500/20 text-red-400'
          }`}>
            <div className={`w-2 h-2 rounded-full ${m.status === 'operational' ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
            <span className="text-sm font-medium">
              {m.status === 'operational' ? t('dashboard.allServicesActive') : t('dashboard.servicesDown')}
            </span>
          </div>
        )}

        {loading && !m ? (
          <div className="text-center py-20 text-white/30">{t('dashboard.loading')}</div>
        ) : m ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
              <MetricCard icon={Cpu} label={t('dashboard.cpu')} value={`${m.cpu}%`} color="bg-blue-500/20" />
              <MetricCard icon={HardDrive} label={t('dashboard.memory')} value={`${m.memory}%`} unit={`${m.memoryUsed}/${m.memoryTotal} MB`} color="bg-purple-500/20" />
              <MetricCard icon={Activity} label={t('dashboard.latency')} value={`${m.latency}`} unit="ms" color="bg-emerald-500/20" />
              <MetricCard icon={Clock} label={t('dashboard.uptime')} value={formatUptime(m.uptime)} color="bg-amber-500/20" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white/[0.04] border border-white/[0.08] rounded-lg p-5">
                <h2 className="text-sm font-semibold text-white/70 mb-4 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-purple-400" />
                  {t('dashboard.services')}
                </h2>
                <div className="space-y-3">
                  {m.services && Object.entries(m.services).map(([name, status]) => (
                    <div key={name} className="flex items-center justify-between">
                      <span className="text-sm text-white/60">{serviceName(name)}</span>
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        status === 'online' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                      }`}>
                        {status === 'online' ? t('common.active') : t('common.offline')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white/[0.04] border border-white/[0.08] rounded-lg p-5">
                <h2 className="text-sm font-semibold text-white/70 mb-4 flex items-center gap-2">
                  <Box className="w-4 h-4 text-blue-400" />
                  {t('dashboard.quickAccess')}
                </h2>
                <div className="space-y-2">
                  {[
                    { path: '/plugins', titleKey: 'dashboard.pluginManagement', descKey: 'dashboard.pluginManagementDesc' },
                    { path: '/component-vault', titleKey: 'dashboard.components', descKey: 'dashboard.componentsDesc' },
                    { path: '/instructions', titleKey: 'dashboard.apiDocs', descKey: 'dashboard.apiDocsDesc' },
                  ].map(item => (
                    <button
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      className="w-full text-right px-4 py-3 bg-white/[0.03] border border-white/[0.06] rounded-lg hover:bg-white/[0.06] hover:border-white/[0.12] transition-all"
                    >
                      <div className="text-sm text-white/80 font-medium">{t(item.titleKey)}</div>
                      <div className="text-xs text-white/30 mt-0.5">{t(item.descKey)}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-20">
            <Layers className="w-12 h-12 text-white/10 mx-auto mb-4" />
            <p className="text-white/30 text-sm">{t('dashboard.connectionFailed')}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-white/[0.06] border border-white/10 rounded-lg text-sm text-white/60 hover:text-white transition-colors"
            >
              {t('dashboard.retry')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function formatUptime(seconds) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

function serviceName(key) {
  const map = {
    artemisApi: 'Artemis API',
    plugins: 'Plugin Engine',
    database: 'Database',
  };
  return map[key] || key;
}
