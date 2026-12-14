import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Database, AlertTriangle } from 'lucide-react';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 'Content-Type': 'application/json' });
const isJsonResponse = (res) => res.ok && (res.headers.get('content-type') || '').includes('application/json');

export default function DatabaseTab() {
  const [dbStatus, setDbStatus] = useState(null);
  const [tables, setTables] = useState([]);
  const [activeDb, setActiveDb] = useState('pixelstack_db');
  const [error, setError] = useState(null);
  const isMountedRef = useRef(true);
  const requestSeqRef = useRef(0);

  const fetchStatus = useCallback(async (signal, seq) => {
    const isStale = () => !isMountedRef.current || signal?.aborted || seq !== requestSeqRef.current;
    try {
      const res = await fetch(`${API}/api/admin/system/db/status`, { headers: auth(), signal });
      if (isStale()) return;
      if (!res.ok) {
        setError(
          res.status === 401
            ? 'Unauthorized (401): please sign in again.'
            : `Failed to load database status (HTTP ${res.status})`
        );
        return;
      }
      if (!isJsonResponse(res)) {
        setError('Unexpected response format from server.');
        return;
      }
      const data = await res.json();
      if (isStale()) return;
      setDbStatus(data);
    } catch (e) {
      if (e.name === 'AbortError' || isStale()) return;
      console.error(e);
      setError(e.message || 'Failed to load database status.');
    }
  }, []);

  const fetchTables = useCallback(async (signal, seq) => {
    const isStale = () => !isMountedRef.current || signal?.aborted || seq !== requestSeqRef.current;
    try {
      const res = await fetch(`${API}/api/admin/system/db/tables?db=${encodeURIComponent(activeDb)}`, { headers: auth(), signal });
      if (isStale()) return;
      if (!res.ok) {
        setError(
          res.status === 401
            ? 'Unauthorized (401): please sign in again.'
            : `Failed to load database tables (HTTP ${res.status})`
        );
        return;
      }
      if (!isJsonResponse(res)) {
        setError('Unexpected response format from server.');
        return;
      }
      const d = await res.json();
      if (isStale()) return;
      setTables(d.tables || []);
    } catch (e) {
      if (e.name === 'AbortError' || isStale()) return;
      console.error(e);
      setError(e.message || 'Failed to load database tables.');
    }
  }, [activeDb]);

  useEffect(() => {
    isMountedRef.current = true;
    const seq = ++requestSeqRef.current;
    const controller = new AbortController();
    setError(null);
    fetchStatus(controller.signal, seq);
    fetchTables(controller.signal, seq);
    return () => {
      isMountedRef.current = false;
      controller.abort();
    };
  }, [fetchStatus, fetchTables]);

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-white">Database Management</h2>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Status */}
      {dbStatus && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Connections</div>
            <div className="text-xl font-bold text-white">{dbStatus.connections?.total || 0}</div>
            <div className="text-xs text-neutral-500">{dbStatus.connections?.active} active / {dbStatus.connections?.idle} idle</div>
          </div>
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">DB Size</div>
            <div className="text-xl font-bold text-white">{dbStatus.size}</div>
          </div>
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Database</div>
            <div className="text-xl font-bold text-white">{dbStatus.database}</div>
          </div>
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Version</div>
            <div className="text-sm font-medium text-white">{dbStatus.version}</div>
          </div>
        </div>
      )}

      {/* DB selector */}
      <div className="flex gap-2">
        {['pixelstack_db', 'strapi_core_db'].map((db) => (
          <button
            key={db}
            onClick={() => setActiveDb(db)}
            className={`px-3 py-1.5 rounded-lg text-sm ${activeDb === db ? 'bg-indigo-600 text-white' : 'bg-white/5 border border-white/10 text-neutral-400'}`}
          >
            {db}
          </button>
        ))}
      </div>

      {/* Tables */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 text-sm font-medium text-neutral-300">Tables ({tables.length})</div>
        <div className="max-h-64 overflow-y-auto">
          {tables.map((t, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-2 border-b border-white/5 hover:bg-white/[0.02]">
              <div className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-neutral-500" />
                <span className="text-sm text-white">{t.name}</span>
              </div>
              <span className="text-xs text-neutral-500">{t.size}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Query tool disabled */}
      <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-sm text-neutral-300">
          <div className="font-medium text-amber-300">SQL Query Tool Disabled</div>
          <p className="text-xs text-neutral-400 mt-1">
            Arbitrary SQL execution is disabled in the admin API for security. Use read-only status and table inspection above, or connect via a restricted database client for ad-hoc queries.
          </p>
        </div>
      </div>
    </div>
  );
}
