import React, { useState, useEffect, useCallback, useRef } from 'react';
import { RefreshCw, Cpu } from 'lucide-react';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 'Content-Type': 'application/json' });

export default function WorkersTab() {
  const [workers, setWorkers] = useState(null);
  const [scaling, setScaling] = useState(false);
  const [targetCount, setTargetCount] = useState(4);
  const [fetchError, setFetchError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const timeoutRef = useRef(null);
  const isMountedRef = useRef(true);
  const fetchSeqRef = useRef(0);

  const fetchWorkers = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setFetchError(null);
    try {
      const res = await fetch(`${API}/api/admin/system/workers`, { headers: auth() });
      if (!isMountedRef.current || seq !== fetchSeqRef.current) return;
      if (!res.ok) {
        setFetchError(
          res.status === 401
            ? 'Unauthorized (401): please sign in again.'
            : `Failed to load workers (HTTP ${res.status})`
        );
        return;
      }
      const data = await res.json();
      if (isMountedRef.current && seq === fetchSeqRef.current) setWorkers(data);
    } catch (e) {
      console.error(e);
      if (isMountedRef.current && seq === fetchSeqRef.current) {
        setFetchError(e.message || 'Failed to load workers.');
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    fetchWorkers();
    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [fetchWorkers]);

  const scale = async () => {
    setScaling(true);
    setActionError(null);
    try {
      const res = await fetch(`${API}/api/admin/system/workers/scale`, {
        method: 'POST',
        headers: auth(),
        body: JSON.stringify({ count: targetCount }),
      });
      if (!res.ok) {
        if (isMountedRef.current) {
          setActionError(
            res.status === 401
              ? 'Unauthorized (401): please sign in again.'
              : `Failed to scale workers (HTTP ${res.status})`
          );
        }
        return;
      }
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (isMountedRef.current) {
        timeoutRef.current = setTimeout(() => {
          timeoutRef.current = null;
          if (isMountedRef.current) fetchWorkers();
        }, 5000);
      }
    } catch (e) {
      console.error(e);
      if (isMountedRef.current) {
        setActionError(e.message || 'Failed to scale workers.');
      }
    } finally {
      if (isMountedRef.current) {
        setScaling(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">Workers & Replicas</h2>
        <button onClick={fetchWorkers} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className="w-4 h-4" /> Refresh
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

      {/* Worker count */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <div className="text-sm font-medium text-neutral-300 mb-3">Node.js Cluster Workers</div>
        <div className="flex items-center gap-4">
          <div className="text-3xl font-bold text-white">{workers?.count || 0}</div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <label className="text-xs text-neutral-500">Target:</label>
              <input
                type="number"
                min={1}
                max={16}
                value={targetCount}
                onChange={(e) => setTargetCount(parseInt(e.target.value) || 1)}
                className="w-20 px-2 py-1 rounded-md bg-black/40 border border-white/10 text-sm text-white text-center"
              />
              <button
                onClick={scale}
                disabled={scaling || targetCount === workers?.count}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-500 disabled:opacity-50"
              >
                {scaling ? 'Scaling...' : 'Apply'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Worker list */}
      {workers?.workers?.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 text-sm font-medium text-neutral-300">Running Workers</div>
          <div className="divide-y divide-white/5">
            {workers.workers.map((w, i) => (
              <div key={i} className="flex items-start gap-3 px-4 py-3">
                <Cpu className="w-4 h-4 text-neutral-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-sm">
                  <div><span className="text-neutral-500">PID:</span> <span className="text-white">{w.pid}</span></div>
                  <div><span className="text-neutral-500">CPU:</span> <span className="text-white">{w.cpu}</span></div>
                  <div><span className="text-neutral-500">MEM:</span> <span className="text-white">{w.mem}</span></div>
                  <div><span className="text-neutral-500">Uptime:</span> <span className="text-white">{w.uptime}</span></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
