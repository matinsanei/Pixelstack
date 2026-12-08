import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, Layers, Cpu, HardDrive, Clock, Activity, Zap, Box, ChevronRight } from 'lucide-react';
import Ferrofluid from '../../components/backgrounds/Ferrofluid';
import { useMe } from '../../hooks/useMe';

const API_URL = import.meta.env.VITE_API_URL || '';

function MetricCard({ icon: Icon, label, value, unit }) {
  return (
    <div className="bg-white/[0.04] border border-white/[0.08] rounded-md p-4 sm:p-5 backdrop-blur-sm">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-white/80" />
        </div>
        <span className="text-xs text-white/50 font-medium uppercase tracking-wider truncate">{label}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <span className="text-2xl sm:text-3xl font-bold text-white tabular-nums tracking-tight">{value}</span>
        {unit && <span className="text-sm text-white/40">{unit}</span>}
      </div>
    </div>
  );
}

export default function ProjectDashboard() {
  const navigate = useNavigate();
  const { isAdmin } = useMe();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const url = API_URL ? `${API_URL}/api/dashboard/metrics` : '/api/dashboard/metrics';
        const res = await fetch(url);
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
    <div className="w-full min-h-full bg-[#050505] relative overflow-hidden">
      {/* Ferrofluid backdrop (reactbits, unmodified) — monochrome, non-interactive */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <Ferrofluid
          colors={['#ffffff', '#818cf8', '#22d3ee']}
          backgroundColor="#050505"
          speed={0.4}
          scale={1.4}
          turbulence={0.9}
          fluidity={0.12}
          rimWidth={0.2}
          sharpness={2.5}
          shimmer={1.5}
          glow={2}
          flowDirection="down"
          opacity={0.85}
          mouseInteraction={false}
          dpr={1}
        />
        {/* Readability fades */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#050505]/80 via-transparent to-[#050505]/90" />
      </div>

      <div className="relative z-10 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Dashboard</h1>
            <p className="text-sm text-white/40 mt-1">System status & services</p>
          </div>
          <div className="flex items-center gap-2">
            {(() => {
              const isOperational = m && (m.status === 'OPTIMAL' || m.status === 'operational' || m.status === 'healthy');
              const degraded = m && m.status === 'DEGRADED';
              return (
                <span className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium min-h-[44px] sm:min-h-0 ${
                  !m
                    ? 'bg-white/[0.04] border-white/10 text-white/40'
                    : isOperational
                      ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      : degraded
                        ? 'bg-amber-500/10 border-amber-500/25 text-amber-300'
                        : 'bg-red-500/10 border-red-500/25 text-red-300'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    !m ? 'bg-white/30' : isOperational ? 'bg-emerald-400 animate-pulse' : degraded ? 'bg-amber-400' : 'bg-red-400'
                  }`} />
                  {!m ? 'Checking…' : isOperational ? 'Operational' : degraded ? 'Degraded' : 'Issues'}
                </span>
              );
            })()}
            <button
              onClick={() => navigate('/settings')}
              aria-label="Settings"
              title="Settings"
              className="p-2.5 sm:px-4 sm:py-2 bg-white/[0.06] border border-white/10 rounded-md text-white/70 hover:text-white hover:bg-white/[0.1] transition-colors flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] sm:min-h-0 sm:min-w-0"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline text-sm">Settings</span>
            </button>
          </div>
        </div>

        {loading && !m ? (
          <div className="text-center py-20 text-white/30">Loading...</div>
        ) : m ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
              <MetricCard icon={Cpu} label="CPU" value={`${m.cpu}%`} />
              <MetricCard icon={HardDrive} label="Memory" value={`${m.memory}%`} />
              <MetricCard icon={Activity} label="Latency" value={`${m.latency}`} unit="ms" />
              <MetricCard icon={Clock} label="Uptime" value={m.uptime <= 100 ? `${m.uptime}%` : formatUptime(m.uptime)} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
              <div className="bg-white/[0.04] border border-white/[0.08] rounded-md p-4 sm:p-5 backdrop-blur-sm">
                <h2 className="text-sm font-semibold text-white/70 mb-4 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-white/60" />
                  {m.services ? 'Services' : 'Requests'}
                </h2>
                <div className="space-y-3">
                  {m.services ? (
                    Object.entries(m.services).map(([name, status]) => (
                      <div key={name} className="flex items-center justify-between">
                        <span className="text-sm text-white/60">{serviceName(name)}</span>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          status === 'online' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'
                        }`}>
                          {status === 'online' ? 'Active' : 'Offline'}
                        </span>
                      </div>
                    ))
                  ) : m.requests ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-white/60">Total</span>
                        <span className="text-sm text-white font-medium">{m.requests.total}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-white/60">Success</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400">{m.requests.success}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-white/60">Success Rate</span>
                        <span className="text-sm text-white font-medium">{m.requests.successRate}%</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-white/60">Req / Min</span>
                        <span className="text-sm text-white font-medium">{m.requests.requestsPerMinute}</span>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-white/30">No data</p>
                  )}
                </div>
              </div>

              <div className="bg-white/[0.04] border border-white/[0.08] rounded-md p-4 sm:p-5 backdrop-blur-sm">
                <h2 className="text-sm font-semibold text-white/70 mb-4 flex items-center gap-2">
                  <Box className="w-4 h-4 text-white/60" />
                  Quick Access
                </h2>
                <div className="space-y-2">
                  {[
                    { path: '/plugins', title: 'Plugin Management', desc: 'Install & configure plugins' },
                    { path: '/component-vault', title: 'Components', desc: 'Component archive' },
                    { path: '/instructions', title: 'API Docs', desc: 'Developer reference' },
                    ...(isAdmin ? [{ path: '/admin', title: 'Admin', desc: 'Quotas, keys & tokens per user', admin: true }] : []),
                  ].map(item => (
                    <button
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      className="w-full text-left px-4 py-3 min-h-[56px] bg-white/[0.03] border border-white/[0.06] rounded-md hover:bg-white/[0.06] hover:border-white/[0.12] transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm text-white/80 font-medium">{item.title}</div>
                        <div className="text-xs text-white/30 mt-0.5">{item.desc}</div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-white/25 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-20">
            <Layers className="w-12 h-12 text-white/10 mx-auto mb-4" />
            <p className="text-white/30 text-sm">Could not connect to server</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-white/[0.06] border border-white/10 rounded-lg text-sm text-white/60 hover:text-white transition-colors"
            >
              Retry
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
