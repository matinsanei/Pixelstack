import React, { useState } from 'react';
import { AlertTriangle, Zap } from 'lucide-react';
import { getAccessToken, removeAccessToken } from '../../../services/authStore';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => {
  const token = getAccessToken();
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' };
};

export default function FailoverTab() {
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [message, setMessage] = useState(null);
  const [executing, setExecuting] = useState(false);

  const CHAOS_ACTIONS = [
    { id: 'kill-custom-api', label: 'Kill Custom API', desc: 'Kills the Custom API container. Auto-restarts in 30s.', confirm: 'KILL', endpoint: '/chaos/kill/custom-api' },
    { id: 'kill-strapi', label: 'Kill Strapi CMS', desc: 'Kills the Strapi container. Auto-restarts in 30s.', confirm: 'KILL', endpoint: '/chaos/kill/strapi-enterprise' },
    { id: 'kill-web', label: 'Kill Web Frontend', desc: 'Kills the Next.js container. Auto-restarts in 30s.', confirm: 'KILL', endpoint: '/chaos/kill/web-frontend' },
    { id: 'kill-artemis', label: 'Kill Artemis API', desc: 'Kills the Artemis API container.', confirm: 'KILL', endpoint: '/chaos/kill/artemis-api' },
    { id: 'redis-failover', label: 'Redis Sentinel Failover', desc: 'Triggers Redis Sentinel failover to replica.', confirm: 'FAILOVER', endpoint: '/redis/failover' },
  ];

  const executeAction = async (action) => {
    if (confirmText !== action.confirm) return;
    setExecuting(true);
    try {
      const res = await fetch(`${API}/api/admin/system${action.endpoint}`, {
        method: 'POST',
        headers: auth(),
        body: JSON.stringify({ confirm: true }),
      });
      if (res.status === 401) {
        removeAccessToken();
        setMessage({ type: 'error', text: 'Session expired — please sign in again.' });
        return;
      }
      const isJson = res.headers.get('content-type')?.includes('application/json');
      const data = isJson ? await res.json() : {};
      if (res.ok) {
        setMessage({ type: 'success', text: data.message || 'Action executed' });
      } else {
        setMessage({ type: 'error', text: data.error || `Failed (HTTP ${res.status})` });
      }
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    } finally {
      setExecuting(false);
      setConfirmAction(null);
      setConfirmText('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-amber-400" />
        <h2 className="text-xl font-semibold text-white">Failover & Chaos Testing</h2>
      </div>

      <div className="px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-sm text-amber-300">
        These actions can cause real service disruptions. Use only for testing and recovery drills.
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm ${
          message.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' :
          'bg-red-500/10 border border-red-500/20 text-red-300'
        }`}>{message.text}</div>
      )}

      <div className="space-y-3">
        {CHAOS_ACTIONS.map((action) => (
          <div key={action.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-white">{action.label}</div>
                <div className="text-xs text-neutral-500">{action.desc}</div>
              </div>
              <button
                onClick={() => { setConfirmAction(action.id); setConfirmText(''); }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-amber-600/20 border border-amber-500/30 text-xs text-amber-300 hover:bg-amber-600/30"
              >
                <Zap className="w-3 h-3" /> Execute
              </button>
            </div>

            {confirmAction === action.id && (
              <div className="mt-3 p-3 rounded-lg bg-red-500/5 border border-red-500/20 flex flex-wrap items-center gap-2">
                <span className="text-xs text-red-300">Type <strong>{action.confirm}</strong>:</span>
                <input
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="w-32 px-2 py-1 rounded-md bg-black/40 border border-white/10 text-xs text-white"
                />
                <button
                  onClick={() => executeAction(action)}
                  disabled={confirmText !== action.confirm || executing}
                  className="px-3 py-1 rounded-md bg-red-600 text-white text-xs disabled:opacity-50"
                >
                  {executing ? 'Running...' : 'Confirm'}
                </button>
                <button
                  onClick={() => { setConfirmAction(null); setConfirmText(''); }}
                  className="px-3 py-1 rounded-md bg-white/5 border border-white/10 text-xs text-neutral-400"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
