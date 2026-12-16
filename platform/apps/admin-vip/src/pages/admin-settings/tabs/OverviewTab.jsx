import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RefreshCw, RotateCcw, Server } from 'lucide-react';

const API = import.meta.env.VITE_ADMIN_API_URL || '';

function StatusDot({ status }) {
  const color = status === 'online' ? 'bg-emerald-400' : status === 'offline' ? 'bg-red-400' : 'bg-yellow-400';
  return <span className={`inline-block w-2.5 h-2.5 rounded-full ${color}`} />;
}

export default function OverviewTab() {
  const [services, setServices] = useState([]);
  const [resources, setResources] = useState(null);
  const [loading, setLoading] = useState(true);
  const [restarting, setRestarting] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const timeoutRef = useRef(null);
  const isMountedRef = useRef(true);
  const fetchSeqRef = useRef(0);

  const fetchStatus = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setFetchError(null);
    try {
      const token = sessionStorage.getItem('pixelstack_admin_token');
      const headers = { Authorization: `Bearer ${token}` };
      const [svcRes, resRes] = await Promise.all([
        fetch(`${API}/api/admin/system/status`, { headers }),
        fetch(`${API}/api/admin/system/resources`, { headers }),
      ]);
      if (!isMountedRef.current || seq !== fetchSeqRef.current) return;
      if (!svcRes.ok || !resRes.ok) {
        const failedRes = !svcRes.ok ? svcRes : resRes;
        setFetchError(
          failedRes.status === 401
            ? 'Unauthorized (401): please sign in again.'
            : `Failed to load system status (HTTP ${failedRes.status})`
        );
      }
      if (svcRes.ok) {
        const svcData = await svcRes.json();
        if (isMountedRef.current && seq === fetchSeqRef.current) setServices(svcData);
      }
      if (resRes.ok) {
        const resData = await resRes.json();
        if (isMountedRef.current && seq === fetchSeqRef.current) setResources(resData);
      }
    } catch (e) {
      console.error(e);
      if (isMountedRef.current && seq === fetchSeqRef.current) {
        setFetchError(e.message || 'Failed to load system status.');
      }
    } finally {
      if (isMountedRef.current && seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    fetchStatus();
    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [fetchStatus]);

  const restart = async (service) => {
    setRestarting(service);
    setActionError(null);
    try {
      const token = sessionStorage.getItem('pixelstack_admin_token');
      const res = await fetch(`${API}/api/admin/system/restart/${service}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        if (isMountedRef.current) {
          setActionError(
            res.status === 401
              ? 'Unauthorized (401): please sign in again.'
              : `Failed to restart ${service} (HTTP ${res.status})`
          );
        }
        return;
      }
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (isMountedRef.current) {
        timeoutRef.current = setTimeout(() => {
          timeoutRef.current = null;
          if (isMountedRef.current) fetchStatus();
        }, 3000);
      }
    } catch (e) {
      console.error(e);
      if (isMountedRef.current) {
        setActionError(e.message || `Failed to restart ${service}.`);
      }
    } finally {
      if (isMountedRef.current) {
        setRestarting(null);
      }
    }
  };

  const online = services.filter((s) => s.status === 'online').length;
  const offline = services.filter((s) => s.status === 'offline').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">System Overview</h2>
        <button onClick={fetchStatus} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {fetchError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {fetchError}
        </div>
      )}

      {actionError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {actionError}
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4">
          <div className="text-2xl font-bold text-emerald-400">{online}</div>
          <div className="text-sm text-emerald-300/70">Services Online</div>
        </div>
        <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4">
          <div className="text-2xl font-bold text-red-400">{offline}</div>
          <div className="text-sm text-red-300/70">Services Offline</div>
        </div>
        <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 p-4">
          <div className="text-2xl font-bold text-blue-400">{resources?.memory?.percent || 0}%</div>
          <div className="text-sm text-blue-300/70">Memory Used</div>
        </div>
      </div>

      {/* Service grid */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 text-sm font-medium text-neutral-300">Services</div>
        <div className="divide-y divide-white/5">
          {services.map((svc) => (
            <div key={svc.name} className="flex items-center justify-between px-4 py-3 hover:bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <StatusDot status={svc.status} />
                <div>
                  <div className="text-sm font-medium text-white">{svc.label}</div>
                  <div className="text-xs text-neutral-500">{svc.name}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-neutral-500">{svc.latencyMs}ms</span>
                <button
                  onClick={() => restart(svc.name)}
                  disabled={restarting === svc.name}
                  className="px-2.5 py-1 text-xs rounded-md bg-white/5 border border-white/10 text-neutral-400 hover:bg-white/10 disabled:opacity-50"
                >
                  {restarting === svc.name ? 'Restarting...' : 'Restart'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Resources */}
      {resources && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <div className="text-sm font-medium text-neutral-300 mb-3">System Resources</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-neutral-500 mb-1">CPU</div>
              <div className="h-2 rounded-full bg-white/10">
                <div className="h-2 rounded-full bg-blue-500 transition-all" style={{ width: `${resources.cpu?.percent || 0}%` }} />
              </div>
              <div className="text-xs text-neutral-400 mt-1">{resources.cpu?.percent?.toFixed(1)}%</div>
            </div>
            <div>
              <div className="text-xs text-neutral-500 mb-1">Memory</div>
              <div className="h-2 rounded-full bg-white/10">
                <div className="h-2 rounded-full bg-emerald-500 transition-all" style={{ width: `${resources.memory?.percent || 0}%` }} />
              </div>
              <div className="text-xs text-neutral-400 mt-1">{resources.memory?.usedMB}MB / {resources.memory?.totalMB}MB</div>
            </div>
            <div>
              <div className="text-xs text-neutral-500 mb-1">Disk</div>
              <div className="h-2 rounded-full bg-white/10">
                <div className="h-2 rounded-full bg-amber-500 transition-all" style={{ width: `${resources.disk?.percent || 0}%` }} />
              </div>
              <div className="text-xs text-neutral-400 mt-1">{resources.disk?.used} / {resources.disk?.total}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
