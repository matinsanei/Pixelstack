import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, CheckCircle, XCircle } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}` });

export default function IntegrationsTab() {
  const [integrations, setIntegrations] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchIntegrations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/system/integrations`, { headers: auth() });
      if (res.ok) setIntegrations(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchIntegrations(); }, [fetchIntegrations]);

  const connected = integrations.filter((i) => i.status === 'connected').length;
  const disconnected = integrations.filter((i) => i.status !== 'connected').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">Integrations</h2>
        <button onClick={fetchIntegrations} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4">
          <div className="text-2xl font-bold text-emerald-400">{connected}</div>
          <div className="text-sm text-emerald-300/70">Connected</div>
        </div>
        <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4">
          <div className="text-2xl font-bold text-red-400">{disconnected}</div>
          <div className="text-sm text-red-300/70">Disconnected</div>
        </div>
      </div>

      <div className="space-y-2">
        {integrations.map((intg, i) => (
          <div key={i} className="flex items-center justify-between px-4 py-3 rounded-xl border border-white/10 bg-white/[0.02]">
            <div className="flex items-center gap-3">
              {intg.status === 'connected' ? (
                <CheckCircle className="w-5 h-5 text-emerald-400" />
              ) : (
                <XCircle className="w-5 h-5 text-red-400" />
              )}
              <div>
                <div className="text-sm font-medium text-white">{intg.name}</div>
                <div className="text-xs text-neutral-500 capitalize">{intg.status}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
