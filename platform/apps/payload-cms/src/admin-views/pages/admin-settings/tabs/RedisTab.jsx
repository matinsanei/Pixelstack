import React, { useState, useEffect, useCallback } from 'react';
import { Trash2, Zap } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({ Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 'Content-Type': 'application/json' });

export default function RedisTab() {
  const [redis, setRedis] = useState(null);
  const [flushPattern, setFlushPattern] = useState('');
  const [flushing, setFlushing] = useState(false);
  const [message, setMessage] = useState(null);

  const fetchRedis = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/redis/status`, { headers: auth() });
      if (res.ok) setRedis(await res.json());
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { fetchRedis(); }, [fetchRedis]);

  const flush = async () => {
    const flushAll = !flushPattern || flushPattern === '*';
    const confirmed = window.confirm(
      flushAll
        ? 'FLUSH ALL Redis keys? All cache and sessions will be lost.'
        : `Delete all keys matching "${flushPattern}"?`
    );
    if (!confirmed) return;

    setFlushing(true);
    try {
      const res = await fetch(`${API}/api/admin/system/redis/flush`, {
        method: 'POST',
        headers: auth(),
        body: JSON.stringify({ pattern: flushPattern || '*', confirm: true }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: data.message || `Flushed ${data.deleted} keys` });
        fetchRedis();
      } else {
        setMessage({ type: 'error', text: data.error });
      }
    } catch (e) { setMessage({ type: 'error', text: e.message }); }
    setFlushing(false);
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-white">Redis Management</h2>

      {redis && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Version</div>
            <div className="text-lg font-bold text-white">{redis.version}</div>
          </div>
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Memory</div>
            <div className="text-lg font-bold text-white">{redis.memory}</div>
          </div>
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Hit Rate</div>
            <div className="text-lg font-bold text-white">{redis.hitRate}%</div>
          </div>
          <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4">
            <div className="text-xs text-neutral-500">Keys</div>
            <div className="text-lg font-bold text-white">{redis.keys}</div>
          </div>
        </div>
      )}

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm ${
          message.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' :
          'bg-red-500/10 border border-red-500/20 text-red-300'
        }`}>{message.text}</div>
      )}

      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
        <div className="text-sm font-medium text-neutral-300 mb-3">Flush Cache</div>
        <div className="flex gap-2">
          <input
            value={flushPattern}
            onChange={(e) => setFlushPattern(e.target.value)}
            placeholder="Pattern (e.g., layout:* or leave empty for all)"
            className="flex-1 px-3 py-2 rounded-lg bg-black/40 border border-white/10 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            onClick={flush}
            disabled={flushing}
            className="flex items-center gap-1 px-4 py-2 rounded-lg bg-red-600/20 border border-red-500/30 text-sm text-red-300 hover:bg-red-600/30 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" /> {flushing ? 'Flushing...' : 'Flush'}
          </button>
        </div>
        <div className="mt-2 text-xs text-neutral-500">Quick patterns: <button onClick={() => setFlushPattern('layout:*')} className="text-indigo-400 hover:underline">layout:*</button>, <button onClick={() => setFlushPattern('blog:*')} className="text-indigo-400 hover:underline">blog:*</button>, <button onClick={() => setFlushPattern('')} className="text-indigo-400 hover:underline">all</button></div>
      </div>
    </div>
  );
}
