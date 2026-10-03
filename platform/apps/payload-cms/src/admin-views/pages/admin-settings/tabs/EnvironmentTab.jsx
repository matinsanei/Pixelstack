import React, { useState, useEffect } from 'react';
import { Key, Save, RefreshCw, CheckCircle2 } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({
  Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`,
  'Content-Type': 'application/json'
});

const SECRET_KEYS = ['SALEOR_ADMIN_AUTH_TOKEN', 'SALEOR_WEBHOOK_SECRET', 'STRAPI_API_TOKEN', 'AMADAST_API_TOKEN', 'POSTEX_API_KEY'];

const DESCRIPTIONS = {
  SALEOR_ADMIN_AUTH_TOKEN: 'Saleor admin authentication token for GraphQL API access',
  SALEOR_WEBHOOK_SECRET: 'Secret for Saleor webhook authentication',
  STRAPI_API_TOKEN: 'API token for Strapi CMS integration',
  AMADAST_API_TOKEN: 'Amadast shipping calculator API token (optional — sent as Bearer if set; leave empty if Amadast uses Origin-only auth)',
  POSTEX_API_KEY: 'Postex x-api-key for shipping/quotes & parcels/bulk (api.postex.ir). Keep secret — used as x-api-key header.'
};

export default function EnvironmentTab() {
  const [status, setStatus] = useState({});
  const [values, setValues] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const isSet = (key) => Boolean(status[key] && status[key].set);
  const last5 = (key) => (status[key] && status[key].last5) || null;

  const fetchStatus = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`${API}/api/admin/system/environment`, { headers: auth() });
      if (res.ok) {
        const data = await res.json();
        const map = {};
        (Array.isArray(data) ? data : []).forEach(({ key, set, last5 }) => {
          map[key] = { set: Boolean(set), last5: last5 || null };
        });
        setStatus(map);
      } else {
        setMessage({ type: 'error', text: `Failed to load environment status (${res.status})` });
      }
    } catch (e) {
      console.error('Failed to load environment status:', e);
      setMessage({ type: 'error', text: `Failed to load environment status: ${e.message}` });
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleChange = (key, value) => {
    setValues(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const toUpdate = SECRET_KEYS.filter(k => (values[k] || '').trim());
    if (toUpdate.length === 0) {
      setMessage({ type: 'error', text: 'Type a value for at least one key before saving' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const results = await Promise.all(
        toUpdate.map(async (key) => {
          const res = await fetch(`${API}/api/admin/system/environment/${key}`, {
            method: 'PUT',
            headers: auth(),
            body: JSON.stringify({ value: values[key] })
          });
          return { key, ok: res.ok };
        })
      );
      const failed = results.filter(r => !r.ok);
      if (failed.length === 0) {
        setMessage({ type: 'success', text: 'Environment variables updated successfully' });
        setValues({});
        await fetchStatus();
      } else {
        setMessage({ type: 'error', text: `Failed to save: ${failed.map(f => f.key).join(', ')}` });
      }
    } catch (e) {
      setMessage({ type: 'error', text: `Error saving: ${e.message}` });
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-white">Environment Settings</h2>
        <button onClick={fetchStatus} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' : 'bg-red-500/10 border border-red-500/20 text-red-300'}`}>
          {message.text}
        </div>
      )}

      <div className="space-y-4">
        {SECRET_KEYS.map((key) => (
          <div key={key} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 mb-1">
              <Key className="w-4 h-4 text-indigo-400" />
              <label className="text-sm font-medium text-white">{key}</label>
              {isSet(key) && (
                <span className="inline-flex items-center gap-1 ml-2 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs">
                  <CheckCircle2 className="w-3 h-3" /> Set
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 mb-3">{DESCRIPTIONS[key] || 'Sensitive authentication secret'}</p>
            {isSet(key) && last5(key) && (
              <div className="flex items-center gap-2 mb-3 text-xs text-neutral-400">
                <span>Last 5 chars:</span>
                <code className="px-2 py-1 rounded-md bg-white/5 border border-white/10 font-mono text-emerald-300 tracking-widest">
                  {last5(key)}
                </code>
              </div>
            )}
            <input
              type="password"
              value={values[key] || ''}
              onChange={(e) => handleChange(key, e.target.value)}
              placeholder={isSet(key) ? '••••••••••••' : `Enter ${key.replace(/_/g, ' ').toLowerCase()}...`}
              autoComplete="off"
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
            />
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
        <span className="text-xs text-neutral-500">Empty fields are skipped — existing values are preserved.</span>
      </div>
    </div>
  );
}
