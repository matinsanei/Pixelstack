import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Smartphone,
  X,
} from 'lucide-react';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => ({
  Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`,
  'Content-Type': 'application/json',
});

// `signInMethods` is an ORDERED list: the storefront and the app render the
// first enabled method as the primary action, so the order here IS the UX.
const METHOD_META = {
  google: {
    label: 'Google',
    icon: Globe,
    hint: 'One tap with the Google account already signed in on the device',
  },
  email: {
    label: 'Email code',
    icon: Mail,
    hint: 'A one-time code is emailed to the address',
  },
  otp: {
    label: 'SMS code (OTP)',
    icon: Smartphone,
    hint: 'A one-time code is texted to the phone number',
  },
  password: {
    label: 'Username & password',
    icon: KeyRound,
    hint: 'Last resort — works when nothing else is reachable',
  },
};

const DEFAULT_ORDER = ['google', 'email', 'otp', 'password'];

export default function SignInMethodsTab() {
  const [shops, setShops] = useState([]);
  const [shopId, setShopId] = useState('');
  const [available, setAvailable] = useState(Object.keys(METHOD_META));
  const [enabled, setEnabled] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const loadShops = async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/shops`, { headers: auth() });
      if (!res.ok) throw new Error(`Failed to load shops (${res.status})`);
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setShops(list);
      setShopId((prev) => prev || list[0]?.id || '');
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
      setLoading(false);
    }
  };

  const loadMethods = async (id) => {
    if (!id) return;
    setLoading(true);
    setMessage(null);
    try {
      const res = await fetch(`${API}/api/admin/system/shops/${id}/auth-methods`, {
        headers: auth(),
      });
      if (!res.ok) throw new Error(`Failed to load sign-in methods (${res.status})`);
      const data = await res.json();
      setEnabled(Array.isArray(data.authMethods) ? data.authMethods : []);
      setAvailable(Array.isArray(data.available) && data.available.length ? data.available : Object.keys(METHOD_META));
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    setLoading(false);
  };

  useEffect(() => {
    loadShops();
  }, []);

  useEffect(() => {
    if (shopId) loadMethods(shopId);
  }, [shopId]);

  const disabled = useMemo(
    () => available.filter((m) => !enabled.includes(m)),
    [available, enabled],
  );

  const move = (index, delta) => {
    const next = [...enabled];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setEnabled(next);
  };

  const enable = (method) => setEnabled((prev) => [...prev, method]);
  const disable = (method) => setEnabled((prev) => prev.filter((m) => m !== method));

  const save = async () => {
    if (!shopId) return;
    if (enabled.length === 0) {
      setMessage({ type: 'error', text: 'At least one sign-in method must stay enabled' });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`${API}/api/admin/system/shops/${shopId}/auth-methods`, {
        method: 'PUT',
        headers: auth(),
        body: JSON.stringify({ authMethods: enabled }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Save failed (${res.status})`);
      setEnabled(data.authMethods || enabled);
      setMessage({ type: 'success', text: 'Sign-in methods updated. No restart needed.' });
    } catch (e) {
      setMessage({ type: 'error', text: e.message });
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-white">Sign-in Methods</h2>
          <p className="text-sm text-neutral-400 mt-1">
            The first enabled method is the primary action on the storefront and in the app.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={shopId}
            onChange={(e) => setShopId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-200"
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id} className="bg-neutral-900">
                {s.id}
              </option>
            ))}
          </select>
          <button
            onClick={() => loadMethods(shopId)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
          <button
            onClick={save}
            disabled={saving || loading}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-500/40 text-sm text-indigo-200 hover:bg-indigo-500/30 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`px-4 py-3 rounded-lg text-sm ${
            message.type === 'success'
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
              : 'bg-red-500/10 border border-red-500/20 text-red-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center p-8">
          <RefreshCw className="w-5 h-5 text-indigo-400 animate-spin" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <h3 className="text-sm font-medium text-neutral-300 mb-3">Enabled (in order)</h3>
            {enabled.length === 0 ? (
              <p className="text-sm text-neutral-500">Nothing enabled yet.</p>
            ) : (
              <ul className="space-y-2">
                {enabled.map((method, index) => {
                  const meta = METHOD_META[method] || { label: method, icon: KeyRound, hint: '' };
                  const Icon = meta.icon;
                  return (
                    <li
                      key={method}
                      className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5"
                    >
                      <span className="w-6 text-xs text-neutral-500 tabular-nums">{index + 1}</span>
                      <Icon className="w-4 h-4 text-indigo-300" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-white truncate">{meta.label}</p>
                        <p className="text-xs text-neutral-500 truncate">{meta.hint}</p>
                      </div>
                      <button
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => move(index, 1)}
                        disabled={index === enabled.length - 1}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/10 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => disable(method)}
                        className="p-1.5 rounded-md text-red-300/80 hover:text-red-300 hover:bg-red-500/10"
                        title="Disable"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <h3 className="text-sm font-medium text-neutral-300 mb-3">Disabled</h3>
            {disabled.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-emerald-300">
                <CheckCircle2 className="w-4 h-4" /> All methods are enabled
              </p>
            ) : (
              <ul className="space-y-2">
                {disabled.map((method) => {
                  const meta = METHOD_META[method] || { label: method, icon: KeyRound, hint: '' };
                  const Icon = meta.icon;
                  return (
                    <li
                      key={method}
                      className="flex items-center gap-3 rounded-lg border border-white/5 bg-white/[0.01] px-3 py-2.5"
                    >
                      <Icon className="w-4 h-4 text-neutral-500" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-neutral-400 truncate">{meta.label}</p>
                        <p className="text-xs text-neutral-600 truncate">{meta.hint}</p>
                      </div>
                      <button
                        onClick={() => enable(method)}
                        className="flex items-center gap-1 px-2 py-1 rounded-md text-xs text-neutral-200 bg-white/5 border border-white/10 hover:bg-white/10"
                      >
                        <Plus className="w-3.5 h-3.5" /> Enable
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <button
              onClick={() => setEnabled(DEFAULT_ORDER.filter((m) => available.includes(m)))}
              className="mt-4 text-xs text-neutral-400 hover:text-white underline underline-offset-2"
            >
              Reset to recommended order (Google → Email → OTP → Password)
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
