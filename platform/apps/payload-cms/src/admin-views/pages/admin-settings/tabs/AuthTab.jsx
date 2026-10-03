import React, { useState, useEffect, useCallback } from 'react';
import { Shield, RefreshCw } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 'Content-Type': 'application/json' });

export default function AuthTab() {
  const [auditLog, setAuditLog] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAudit = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/system/audit-log`, { headers: auth() });
      if (res.ok) setAuditLog(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAudit(); }, [fetchAudit]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">Access & Audit</h2>
        <button onClick={fetchAudit} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center gap-2 text-sm font-medium text-neutral-300">
          <Shield className="w-4 h-4" /> Admin Audit Log
        </div>
        {loading ? (
          <div className="p-8 text-center text-neutral-500 text-sm">Loading...</div>
        ) : auditLog.length === 0 ? (
          <div className="p-8 text-center text-neutral-500 text-sm">No admin actions recorded yet</div>
        ) : (
          <div className="divide-y divide-white/5 max-h-96 overflow-y-auto">
            {auditLog.map((entry, i) => (
              <div key={i} className="px-4 py-3 hover:bg-white/[0.02]">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white font-medium">{entry.action}</span>
                  <span className="text-xs text-neutral-500">{new Date(entry.timestamp).toLocaleString()}</span>
                </div>
                <div className="text-xs text-neutral-500 mt-1">by {entry.user} — {entry.details}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
