// src/pages/admin/index.jsx — admin console (LLDAP admins group only).
// Grants (free/paid quotas), BYOK keys FOR users, MCP tokens FOR users.
import React, { useState, useEffect, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldCheck, KeyRound, Ticket, RotateCcw, Plus, FlaskConical, Users } from 'lucide-react';
import { useMe } from '../../hooks/useMe';
import {
  listGrants, setGrant, resetGrant, adminStoreKey, currentProjectId,
  setBulkGrants, fetchGrantMeta, adminTestChat,
  listOfferedAdmin, addOffered, toggleOffered, deleteOffered,
} from '../ai-generator/utils/api';

function fmt(n) {
  if (n === null || n === undefined) return '∞';
  return Number(n).toLocaleString();
}

export default function Admin() {
  const { me, isAdmin, loaded } = useMe();
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ owner: '', plan: 'free', quotaTokens: '250000' });
  const [keyForm, setKeyForm] = useState({ owner: '', provider: 'openai', endpoint: '', apiKey: '', label: '' });
  const [bulk, setBulk] = useState({ plan: 'free', quotaTokens: '250000' });
  const [meta, setMeta] = useState(null);
  const [test, setTest] = useState({ provider: 'openai', endpoint: '', model: '', result: '', testing: false });
  const [offered, setOffered] = useState([]);
  const [modelForm, setModelForm] = useState({ label: '', provider: 'openai', model: '', endpoint: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const reload = useCallback(async () => {
    try {
      const [g, m, om] = await Promise.all([
        listGrants(),
        fetchGrantMeta().catch(() => null),
        listOfferedAdmin().catch(() => null),
      ]);
      setGrants(g.grants || []);
      if (m) setMeta(m.meta || null);
      if (om) setOffered(om.models || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) reload();
    else if (loaded) setLoading(false);
  }, [isAdmin, loaded, reload]);

  if (!loaded || loading) {
    return <div className="p-8 text-white/40 text-sm">Loading…</div>;
  }

  // Critical surface: non-admins never see it (API 403s regardless).
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  const submitGrant = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const quota = form.quotaTokens.trim() === '' ? null : Number(form.quotaTokens);
      await setGrant(form.owner.trim().toLowerCase(), { plan: form.plan, quotaTokens: quota });
      setNotice(`Grant saved for ${form.owner}`);
      setForm({ owner: '', plan: 'free', quotaTokens: '250000' });
      await reload();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitKey = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      await adminStoreKey({
        ...keyForm,
        owner: keyForm.owner.trim().toLowerCase(),
        baseUrl: keyForm.endpoint.trim() || undefined,
        projectId: currentProjectId(),
      });
      setNotice(`Key stored for ${keyForm.owner}${keyForm.endpoint.trim() ? ` (${keyForm.endpoint.trim()})` : ''}`);
      setKeyForm({ owner: '', provider: 'openai', endpoint: '', apiKey: '', label: '' });
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const submitBulk = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      const quota = bulk.quotaTokens.trim() === '' ? null : Number(bulk.quotaTokens);
      const data = await setBulkGrants({ plan: bulk.plan, quotaTokens: quota });
      setNotice(`Bulk updated ${data.updated} grant(s) — new users still get the env default on first chat.`);
      await reload();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const runTest = async (e) => {
    e.preventDefault();
    setTest((t) => ({ ...t, testing: true, result: '' }));
    try {
      const data = await adminTestChat({
        provider: test.provider,
        model: test.model.trim() || undefined,
        baseUrl: test.endpoint.trim() || undefined,
      });
      setTest((t) => ({ ...t, result: `OK · ${data.usage?.total_tokens ?? '?'} tokens · ${String(data.content || '').slice(0, 200)}` }));
    } catch (err) {
      setTest((t) => ({ ...t, result: `FAIL · ${err.message}` }));
    } finally {
      setTest((t) => ({ ...t, testing: false }));
    }
  };

  const submitModel = async (e) => {
    e.preventDefault();
    setBusy(true);
    setNotice('');
    try {
      await addOffered({ ...modelForm, endpoint: modelForm.endpoint.trim() || undefined });
      setNotice(`Model offered: ${modelForm.label}`);
      setModelForm({ label: '', provider: 'openai', model: '', endpoint: '' });
      await reload();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const flipModel = async (id, enabled) => {
    try {
      await toggleOffered(id, enabled);
      await reload();
    } catch (err) {
      setNotice(err.message);
    }
  };

  const removeModel = async (id) => {
    try {
      await deleteOffered(id);
      await reload();
    } catch (err) {
      setNotice(err.message);
    }
  };

  const doReset = async (owner) => {
    setBusy(true);
    try {
      await resetGrant(owner);
      setNotice(`Usage reset for ${owner}`);
      await reload();
    } catch (err) {
      setNotice(err.message);
    } finally {
      setBusy(false);
    }
  };

  const inputCls = 'h-10 rounded-md bg-white/[0.04] border border-white/10 px-3 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-white/30';

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-5xl mx-auto">
      <div className="flex items-center gap-2 mb-1">
        <ShieldCheck className="w-5 h-5 text-white/70" />
        <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Admin</h1>
      </div>
      <p className="text-sm text-white/40 mb-6">
        Signed in as <span className="font-mono text-white/70">{me?.id}</span> · quotas, keys and tokens per user.
      </p>

      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}
      {notice && <p className="mb-4 text-sm text-emerald-300">{notice}</p>}

      <h2 className="text-sm font-semibold text-white/70 mb-3">Offered models</h2>
      <p className="mb-3 text-xs text-white/35">
        The ONLY preset models users see in the picker (their own custom models stay). Disable instead of deleting to hide temporarily.
      </p>
      <div className="rounded-md border border-white/10 overflow-hidden mb-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs border-b border-white/10">
              <th className="px-4 py-2.5 font-medium">Label</th>
              <th className="px-4 py-2.5 font-medium">Provider</th>
              <th className="px-4 py-2.5 font-medium">Model</th>
              <th className="px-4 py-2.5 font-medium">Endpoint</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {offered.map((m) => (
              <tr key={m.id} className={`border-b border-white/5 ${m.enabled ? 'text-white/80' : 'text-white/30'}`}>
                <td className="px-4 py-2.5">{m.label}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{m.provider}</td>
                <td className="px-4 py-2.5 font-mono text-xs" dir="ltr">{m.model}</td>
                <td className="px-4 py-2.5 font-mono text-xs truncate max-w-[220px]" dir="ltr">{m.endpoint || '(default)'}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap">
                  <button onClick={() => flipModel(m.id, !m.enabled)} className="text-xs text-white/50 hover:text-white mr-3">
                    {m.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button onClick={() => removeModel(m.id)} className="text-xs text-white/50 hover:text-red-400">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {offered.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-white/30 text-sm">No offered models yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <form onSubmit={submitModel} className="rounded-md border border-white/10 bg-white/[0.02] p-4 sm:p-5 mb-8">
        <h3 className="text-sm font-semibold text-white/80 mb-4">Offer a model</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <input value={modelForm.label} onChange={(e) => setModelForm({ ...modelForm, label: e.target.value })} placeholder="label shown to users" required className={inputCls} />
          <input value={modelForm.model} onChange={(e) => setModelForm({ ...modelForm, model: e.target.value })} placeholder="provider model id (e.g. deepseek-chat)" dir="ltr" required className={inputCls} />
          <select value={modelForm.provider} onChange={(e) => setModelForm({ ...modelForm, provider: e.target.value })} className={`${inputCls} bg-black`}>
            <option value="openai">openai (+compat)</option>
            <option value="anthropic">anthropic</option>
            <option value="google">google</option>
          </select>
          <input value={modelForm.endpoint} onChange={(e) => setModelForm({ ...modelForm, endpoint: e.target.value })} placeholder="endpoint (empty = provider default)" dir="ltr" className={inputCls} />
        </div>
        <button disabled={busy} className="mt-3 h-10 px-6 rounded-md bg-white text-black text-sm font-semibold hover:bg-zinc-200 disabled:opacity-50">
          Add model
        </button>
      </form>

      <h2 className="text-sm font-semibold text-white/70 mb-3">Quota grants</h2>
      {meta && (
        <p className="mb-3 text-xs text-white/35">
          Default free quota for every new user: <span className="text-white/60 tabular-nums">{fmt(meta.freeQuotaDefault)}</span> tokens
          <span className="text-white/25"> (env ARTEMIS_FREE_QUOTA_TOKENS — change needs API restart)</span>
        </p>
      )}
      <div className="rounded-md border border-white/10 overflow-hidden mb-6">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-white/40 text-xs border-b border-white/10">
              <th className="px-4 py-2.5 font-medium">Owner</th>
              <th className="px-4 py-2.5 font-medium">Plan</th>
              <th className="px-4 py-2.5 font-medium text-right">Used</th>
              <th className="px-4 py-2.5 font-medium text-right">Quota</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {grants.map((g) => (
              <tr key={g.owner} className="border-b border-white/5 text-white/80">
                <td className="px-4 py-2.5 font-mono text-xs">{g.owner}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs px-2 py-0.5 rounded ${g.plan === 'paid' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/[0.06] text-white/60'}`}>
                    {g.plan}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{fmt(g.usedTokens)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{fmt(g.quotaTokens)}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    onClick={() => doReset(g.owner)}
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-xs text-white/50 hover:text-white disabled:opacity-50"
                    title="Reset usage to zero"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </td>
              </tr>
            ))}
            {grants.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-white/30 text-sm">No grants yet — first user chat materializes the free tier.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <form onSubmit={submitGrant} className="rounded-md border border-white/10 bg-white/[0.02] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-white/80 mb-1 flex items-center gap-2"><Ticket className="w-4 h-4" /> Set grant</h3>
          <p className="text-xs text-white/35 mb-4">Empty quota = unlimited (paid). Usage resets here, never automatically.</p>
          <div className="grid gap-3">
            <input value={form.owner} onChange={(e) => setForm({ ...form, owner: e.target.value })} placeholder="user email" dir="ltr" required className={inputCls} />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} className={`${inputCls} bg-black`}>
                <option value="free">free</option>
                <option value="paid">paid</option>
              </select>
              <input value={form.quotaTokens} onChange={(e) => setForm({ ...form, quotaTokens: e.target.value })} placeholder="quota tokens (empty = ∞)" dir="ltr" inputMode="numeric" className={inputCls} />
            </div>
            <button disabled={busy} className="h-10 rounded-md bg-white text-black text-sm font-semibold hover:bg-zinc-200 disabled:opacity-50 inline-flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" /> Save grant
            </button>
          </div>
        </form>

        <form onSubmit={submitKey} className="rounded-md border border-white/10 bg-white/[0.02] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-white/80 mb-1 flex items-center gap-2"><KeyRound className="w-4 h-4" /> Provider key for user</h3>
          <p className="text-xs text-white/35 mb-4">Stored encrypted, usable only by that owner (project: current). Endpoint picks the slot — DeepSeek, Kimi, OpenRouter each hold their own key.</p>
          <div className="grid gap-3">
            <input value={keyForm.owner} onChange={(e) => setKeyForm({ ...keyForm, owner: e.target.value })} placeholder="user email" dir="ltr" required className={inputCls} />
            <div className="grid grid-cols-2 gap-3">
              <select value={keyForm.provider} onChange={(e) => setKeyForm({ ...keyForm, provider: e.target.value })} className={`${inputCls} bg-black`}>
                <option value="openai">openai (+compat)</option>
                <option value="anthropic">anthropic</option>
                <option value="google">google</option>
              </select>
              <input value={keyForm.label} onChange={(e) => setKeyForm({ ...keyForm, label: e.target.value })} placeholder="label (optional)" className={inputCls} />
            </div>
            <input value={keyForm.endpoint} onChange={(e) => setKeyForm({ ...keyForm, endpoint: e.target.value })} placeholder="endpoint (empty = provider default, e.g. https://api.deepseek.com/v1)" dir="ltr" className={inputCls} />
            <input value={keyForm.apiKey} onChange={(e) => setKeyForm({ ...keyForm, apiKey: e.target.value })} placeholder="provider API key" dir="ltr" type="password" required className={inputCls} />
            <button disabled={busy} className="h-10 rounded-md bg-white text-black text-sm font-semibold hover:bg-zinc-200 disabled:opacity-50 inline-flex items-center justify-center gap-2">
              <Plus className="w-4 h-4" /> Store key
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <form onSubmit={submitBulk} className="rounded-md border border-white/10 bg-white/[0.02] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-white/80 mb-1 flex items-center gap-2"><Users className="w-4 h-4" /> All users</h3>
          <p className="text-xs text-white/35 mb-4">Apply plan + quota to every existing grant row at once. Does not touch future users (env default).</p>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <select value={bulk.plan} onChange={(e) => setBulk({ ...bulk, plan: e.target.value })} className={`${inputCls} bg-black`}>
                <option value="free">free</option>
                <option value="paid">paid</option>
              </select>
              <input value={bulk.quotaTokens} onChange={(e) => setBulk({ ...bulk, quotaTokens: e.target.value })} placeholder="quota tokens (empty = ∞)" dir="ltr" inputMode="numeric" className={inputCls} />
            </div>
            <button disabled={busy} className="h-10 rounded-md bg-white text-black text-sm font-semibold hover:bg-zinc-200 disabled:opacity-50">
              Apply to all ({grants.length})
            </button>
          </div>
        </form>

        <form onSubmit={runTest} className="rounded-md border border-white/10 bg-white/[0.02] p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-white/80 mb-1 flex items-center gap-2"><FlaskConical className="w-4 h-4" /> Test provider</h3>
          <p className="text-xs text-white/35 mb-4">1-token ping with your own quota. Proves the endpoint + key work before giving them to users.</p>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <select value={test.provider} onChange={(e) => setTest({ ...test, provider: e.target.value })} className={`${inputCls} bg-black`}>
                <option value="openai">openai (+compat)</option>
                <option value="anthropic">anthropic</option>
                <option value="google">google</option>
              </select>
              <input value={test.model} onChange={(e) => setTest({ ...test, model: e.target.value })} placeholder="model (empty = default)" dir="ltr" className={inputCls} />
            </div>
            <input value={test.endpoint} onChange={(e) => setTest({ ...test, endpoint: e.target.value })} placeholder="endpoint (empty = provider default)" dir="ltr" className={inputCls} />
            <button disabled={test.testing} className="h-10 rounded-md bg-white text-black text-sm font-semibold hover:bg-zinc-200 disabled:opacity-50">
              {test.testing ? 'Testing…' : 'Send ping'}
            </button>
            {test.result && (
              <p className={`text-xs font-mono break-all ${test.result.startsWith('OK') ? 'text-emerald-300' : 'text-red-400'}`} dir="ltr">
                {test.result}
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
