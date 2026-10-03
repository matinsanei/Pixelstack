import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}` });

const SERVICES = ['custom-api', 'strapi-enterprise', 'web-frontend', 'postgres-primary', 'redis-master', 'artemis-api'];

export default function LogsTab() {
  const [service, setService] = useState('custom-api');
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/system/logs/${service}?lines=200`, { headers: auth() });
      if (res.ok) { const d = await res.json(); setLogs(d.logs || []); }
    } catch (e) { console.error(e); }
    setLoading(false);
  }, [service]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const filtered = search ? logs.filter((l) => l.toLowerCase().includes(search.toLowerCase())) : logs;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">Service Logs</h2>
        <button onClick={fetchLogs} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="flex gap-3">
        <select
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white"
        >
          {SERVICES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter logs..."
          className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white placeholder-neutral-500"
        />
      </div>

      <div className="rounded-xl border border-white/10 bg-black/40 p-4 max-h-[500px] overflow-y-auto font-mono text-xs">
        {filtered.length === 0 ? (
          <div className="text-neutral-500 text-center py-8">No logs found</div>
        ) : (
          filtered.map((line, i) => (
            <div key={i} className="py-0.5 text-neutral-300 hover:bg-white/[0.02] whitespace-pre-wrap break-all">{line}</div>
          ))
        )}
      </div>
    </div>
  );
}
