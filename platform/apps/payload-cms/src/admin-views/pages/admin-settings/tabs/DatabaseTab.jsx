import React, { useState, useEffect, useCallback } from 'react';
import { Database, Play, AlertTriangle } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 'Content-Type': 'application/json' });

export default function DatabaseTab() {
  const [dbStatus, setDbStatus] = useState(null);
  const [tables, setTables] = useState([]);
  const [query, setQuery] = useState('SELECT * FROM users LIMIT 10;');
  const [queryResult, setQueryResult] = useState(null);
  const [queryError, setQueryError] = useState(null);
  const [running, setRunning] = useState(false);
  const [activeDb, setActiveDb] = useState('pixelstack_db');

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/db/status`, { headers: auth() });
      if (res.ok) setDbStatus(await res.json());
    } catch (e) { console.error(e); }
  }, []);

  const fetchTables = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/db/tables?db=${activeDb}`, { headers: auth() });
      if (res.ok) { const d = await res.json(); setTables(d.tables || []); }
    } catch (e) { console.error(e); }
  }, [activeDb]);

  useEffect(() => { fetchStatus(); fetchTables(); }, [fetchStatus, fetchTables]);

  const runQuery = async () => {
    setRunning(true);
    setQueryError(null);
    setQueryResult(null);
    try {
      const res = await fetch(`${API}/api/admin/system/db/query`, {
        method: 'POST',
        headers: auth(),
        body: JSON.stringify({ query, database: activeDb }),
      });
      const data = await res.json();
      if (res.ok) {
        setQueryResult(data.result);
      } else if (data.needsConfirmation) {
        const res2 = await fetch(`${API}/api/admin/system/db/query`, {
          method: 'POST',
          headers: auth(),
          body: JSON.stringify({ query, database: activeDb, confirmWrite: true }),
        });
        const data2 = await res2.json();
        if (res2.ok) setQueryResult(data2.result);
        else setQueryError(data2.error);
      } else {
        setQueryError(data.error);
      }
    } catch (e) { setQueryError(e.message); }
    setRunning(false);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-white">Database Management</h2>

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

      {/* Query tool */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <div className="text-sm font-medium text-neutral-300 mb-3">Query Tool</div>
        <textarea
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full h-24 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white font-mono resize-none focus:outline-none focus:border-indigo-500"
          placeholder="Enter SQL query..."
        />
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={runQuery}
            disabled={running || !query.trim()}
            className="flex items-center gap-1 px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-sm hover:bg-indigo-500 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'Execute'}
          </button>
          <span className="text-xs text-neutral-500">Database: {activeDb}</span>
        </div>
        {queryError && (
          <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-300 font-mono">{queryError}</div>
        )}
        {queryResult && (
          <pre className="mt-3 p-3 rounded-lg bg-black/40 border border-white/10 text-xs text-neutral-300 font-mono max-h-48 overflow-auto whitespace-pre-wrap">{queryResult}</pre>
        )}
      </div>
    </div>
  );
}
