import React, { useState, useEffect } from 'react';
import { LayoutTemplate, Save, RefreshCw, History, Rocket, RotateCcw } from 'lucide-react';
import { AdminPage, AdminCard, AdminMessage, adminInputCls, adminBtnCls, adminBtnPrimaryCls } from 'components/AdminShell';
import { getAccessToken, handleUnauthorizedResponse } from 'services/authStore';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => {
  const token = getAccessToken();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    'Content-Type': 'application/json',
  };
};
const handleUnauthorized = async (res, setMsg) => {
  if (res.status === 401) {
    const body = await res.json().catch(() => ({}));
    const msg = handleUnauthorizedResponse(body);
    if (setMsg) setMsg({ ok: false, text: msg });
    return true;
  }
  return false;
};

// The starter homepage every new shop is born with. Saved as a new version
// (history kept); provisioning seeds it into the shop's CMS tenant.
export default function CmsTemplates() {
  const [active, setActive] = useState(null);
  const [history, setHistory] = useState([]);
  const [name, setName] = useState('');
  const [blocksJson, setBlocksJson] = useState('[]');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [seedShop, setSeedShop] = useState('');
  const [overwrite, setOverwrite] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [presets, setPresets] = useState([]);
  const [seedPreset, setSeedPreset] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [tplResult, preResult] = await Promise.allSettled([
        fetch(`${API}/api/admin/cms-templates`, { headers: auth(), credentials: 'include' }),
        fetch(`${API}/api/admin/cms-templates/presets`, { headers: auth(), credentials: 'include' }),
      ]);
      if (tplResult.status !== 'fulfilled') throw tplResult.reason;
      const tplRes = tplResult.value;
      if (await handleUnauthorized(tplRes, setMessage)) return;
      const data = await tplRes.json();
      if (!tplRes.ok) throw new Error(data.error || data.message || 'Load failed');
      setActive(data.active || null);
      setHistory(data.history || []);
      if (data.active) {
        setName(data.active.name || '');
        setBlocksJson(JSON.stringify(data.active.blocks || [], null, 2));
      }
      if (preResult.status === 'fulfilled' && preResult.value.ok) {
        const pdata = await preResult.value.json();
        setPresets(pdata.presets || []);
        const def = (pdata.presets || []).find((p) => p.slug === pdata.default);
        if (def && !seedPreset) setSeedPreset(def.slug);
      }
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      let blocks;
      try {
        blocks = JSON.parse(blocksJson);
      } catch {
        throw new Error('Blocks JSON is not valid JSON.');
      }
      const res = await fetch(`${API}/api/admin/cms-templates`, {
        method: 'PUT',
        headers: auth(),
        credentials: 'include',
        body: JSON.stringify({ name: name.trim() || 'Untitled template', blocks }),
      });
      const data = await res.json();
      if (res.status === 401) {
        // Keep the unsaved template in the editor while the user signs in.
        throw new Error(handleUnauthorizedResponse(data));
      }
      if (!res.ok) throw new Error(data.error || data.message || 'Save failed');
      setMessage({ ok: true, text: `Template '${data.template.name}' activated — new shops will use it.` });
      await load();
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setSaving(false);
    }
  };

  const rollback = async (id) => {
    if (!window.confirm('Activate this version as the default template?')) return;
    try {
      const res = await fetch(`${API}/api/admin/cms-templates/${id}/activate`, {
        method: 'POST',
        headers: auth(),
        credentials: 'include',
      });
      const data = await res.json();
      if (res.status === 401) throw new Error(handleUnauthorizedResponse(data));
      if (!res.ok) throw new Error(data.error || data.message || 'Activate failed');
      setMessage({ ok: true, text: 'Template version activated.' });
      await load();
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    }
  };

  const seed = async () => {
    const shop = seedShop.trim().toLowerCase();
    if (!shop) {
      setMessage({ ok: false, text: 'Enter a shop slug to seed.' });
      return;
    }
    const verb = overwrite ? 'OVERWRITE' : 'create if missing';
    const look = seedPreset ? ` with look '${seedPreset}'` : '';
    if (!window.confirm(`Seed homepage for '${shop}' (${verb}${look})?`)) return;
    setSeeding(true);
    try {
      const qs = new URLSearchParams();
      if (overwrite) qs.set('overwrite', 'true');
      if (seedPreset) qs.set('preset', seedPreset);
      const q = qs.toString() ? `?${qs.toString()}` : '';
      const res = await fetch(
        `${API}/api/admin/cms-templates/seed/${encodeURIComponent(shop)}${q}`,
        { method: 'POST', headers: auth(), credentials: 'include' }
      );
      const data = await res.json();
      if (res.status === 401) throw new Error(handleUnauthorizedResponse(data));
      if (!res.ok) throw new Error(data.error || data.message || 'Seed failed');
      setMessage({
        ok: true,
        text: data.created
          ? `Homepage created for '${shop}' (${data.blocks} blocks).`
          : `Homepage already exists for '${shop}' — untouched.`,
      });
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <AdminPage
      icon={<LayoutTemplate className="w-5 h-5 text-amber-400" />}
      title="CMS Default Template"
      description="The starter homepage every new shop is born with. Edit the blocks JSON and save — it becomes the active default immediately (previous versions stay in history for rollback)."
    >
      <AdminMessage message={message} />

      {loading ? (
        <p className="text-neutral-400 text-sm">Loading…</p>
      ) : (
        <>
          <AdminCard>
            <label className="block text-xs text-neutral-400 mb-1">Template name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${adminInputCls} w-full mb-3`}
              placeholder="Starter storefront"
            />
            <label className="block text-xs text-neutral-400 mb-1">
              Blocks JSON — array of {`{ blockType, ...fields }`} (heroCarousel, heroGrid, promotionalBanner, iconGrid, marquee, brandSlider, featuredProducts, newProducts, dailyDeal, hotDeals, cardShowcase, card, categoryShowcase, categoriesBlock, artemisBlock, imageFeatures, searchbar)
            </label>
            <textarea
              value={blocksJson}
              onChange={(e) => setBlocksJson(e.target.value)}
              rows={18}
              spellCheck={false}
              className={`${adminInputCls} w-full font-mono text-xs`}
            />
            <button onClick={save} disabled={saving} className={`${adminBtnPrimaryCls} mt-3`}>
              <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Validate & activate'}
            </button>
          </AdminCard>

          <AdminCard title="Seed a shop homepage" icon={<Rocket className="h-4 w-4" />}>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={seedShop}
                onChange={(e) => setSeedShop(e.target.value)}
                className={adminInputCls}
                placeholder="shop-slug"
              />
              <label className="flex items-center gap-2 text-xs text-neutral-400">
                <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
                Overwrite existing homepage (reset to default)
              </label>
              <select
                value={seedPreset}
                onChange={(e) => setSeedPreset(e.target.value)}
                className={adminInputCls}
                title="Theme look (tokens + starter blocks)"
              >
                <option value="">Default template</option>
                {presets.map((p) => (
                  <option key={p.slug} value={p.slug}>{p.name}{p.isDefault ? ' (default)' : ''}</option>
                ))}
              </select>
              <button onClick={seed} disabled={seeding} className={adminBtnCls}>
                <RefreshCw className="h-4 w-4" /> {seeding ? 'Seeding…' : 'Seed'}
              </button>
            </div>
          </AdminCard>

          <AdminCard title="Version history" icon={<History className="h-4 w-4" />}>
            {history.length === 0 && <p className="text-xs text-neutral-500">No versions yet.</p>}
            <ul className="space-y-2">
              {history.map((v) => (
                <li key={v.id} className="flex items-center justify-between rounded-xl border border-white/10 px-3 py-2 text-sm">
                  <span>
                    {v.name}
                    <span className="ml-2 text-xs text-neutral-500">
                      {Array.isArray(v.blocks) ? v.blocks.length : 0} blocks
                      {v.isActive ? ' · active' : ''}
                    </span>
                  </span>
                  {!v.isActive && (
                    <button onClick={() => rollback(v.id)} className={adminBtnCls}>
                      <RotateCcw className="h-3 w-3" /> Activate
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </AdminCard>
        </>
      )}
    </AdminPage>
  );
}
