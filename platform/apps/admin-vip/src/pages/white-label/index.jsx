import React, { useState, useEffect, useRef } from 'react';
import { Palette, Save, RefreshCw, Store, Globe, Image as ImageIcon, KeyRound } from 'lucide-react';
import { AdminPage, AdminCard, AdminMessage } from 'components/AdminShell';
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

// Editable per-shop fields. Secrets route through the masked environment
// API (values never come back); profile fields (mode/locales/brand) route
// through SHOP_* secret keys as JSON/scalars.
const SECRET_FIELDS = [
  { key: 'FRONTEND_URL', label: 'Storefront URL', hint: 'Public shop address, e.g. https://shop2.example.com' },
  { key: 'NEXT_PUBLIC_MEDIA_URL', label: 'Media base URL', hint: 'MinIO bucket public base' },
  { key: 'ZARINPAL_MERCHANT_ID', label: 'ZarinPal merchant ID', secret: true },
  { key: 'ZARINPAL_ACCESS_TOKEN', label: 'ZarinPal access token', secret: true },
  { key: 'SMS_API_KEY', label: 'SMS API key', secret: true },
  { key: 'SMS_SENDER_NUMBER', label: 'SMS sender line', secret: false },
  { key: 'SMS_TEMPLATE_ID', label: 'SMS verify template ID', secret: false },
  { key: 'EMAIL_HOST', label: 'SMTP host', secret: false },
  { key: 'EMAIL_USER', label: 'SMTP user', secret: false },
  { key: 'EMAIL_PASS', label: 'SMTP password', secret: true },
  { key: 'EMAIL_FROM', label: 'From address', secret: false },
];

export default function WhiteLabel() {
  const [shops, setShops] = useState([]);
  const [shopId, setShopId] = useState('');
  const [loadedShopId, setLoadedShopId] = useState('');
  const loadSeqRef = useRef(0);
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState({});
  const [values, setValues] = useState({});
  const [brand, setBrand] = useState({ name: '', tagline: '', logoUrl: '', primaryColor: '' });
  const [mode, setMode] = useState('full');
  const [locales, setLocales] = useState(['fa', 'en']);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const loadShops = async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/shops`, { headers: auth(), credentials: 'include' });
      if (await handleUnauthorized(res, setMessage)) return;
      if (!res.ok) throw new Error('Failed to load shops');
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setShops(list);
      if (list.length && !shopId) setShopId(list[0].id);
      else if (list.length === 0) setLoading(false);
    } catch (e) {
      setMessage({ ok: false, text: e.message || 'Failed to load shops' });
      setLoading(false);
    }
  };

  const loadShop = async (id) => {
    if (!id) return;
    const seq = ++loadSeqRef.current;
    if (loadedShopId !== id) {
      setProfile(null);
      setStatus({});
      setValues({});
      setMode('full');
      setLocales(['fa', 'en']);
      setBrand({ name: '', tagline: '', logoUrl: '', primaryColor: '' });
    }
    setLoading(true);
    try {
      const [profRes, statRes] = await Promise.all([
        fetch(`${API}/api/admin/system/shops`, { headers: auth(), credentials: 'include' }),
        fetch(`${API}/api/admin/system/shops/${id}/settings`, { headers: auth(), credentials: 'include' }),
      ]);
      if (loadSeqRef.current !== seq) return;
      if ((await handleUnauthorized(profRes, setMessage)) || (await handleUnauthorized(statRes, setMessage))) return;
      if (!profRes.ok || !statRes.ok) throw new Error('Failed to load shop settings');
      const list = await profRes.json();
      if (loadSeqRef.current !== seq) return;
      const p = (Array.isArray(list) ? list : []).find((s) => s.id === id);
      if (p) {
        setProfile(p);
        setMode(p.mode || 'full');
        setLocales(p.locales && p.locales.length ? p.locales : ['fa', 'en']);
        setBrand({ name: '', tagline: '', logoUrl: '', primaryColor: '', ...(p.brand || {}) });
      }
      const stats = await statRes.json();
      if (loadSeqRef.current !== seq) return;
      const map = {};
      (Array.isArray(stats) ? stats : []).forEach((s) => { map[s.key] = s; });
      setStatus(map);
      setValues({});
      setLoadedShopId(id);
    } catch (e) {
      if (loadSeqRef.current === seq) {
        setMessage({ ok: false, text: e.message || 'Failed to load shop settings' });
      }
    } finally {
      if (loadSeqRef.current === seq) {
        setLoading(false);
      }
    }
  };

  useEffect(() => { loadShops(); }, []);
  useEffect(() => { loadShop(shopId); }, [shopId]);

  const envKey = (base) => `${base}_${shopId.toUpperCase()}`;
  const isSet = (base) => Boolean(status[envKey(base)] && status[envKey(base)].set);

  const saveSecret = async (base) => {
    const value = values[base];
    if (!value || !value.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/admin/system/environment/${envKey(base)}`, {
        method: 'PUT',
        headers: auth(),
        credentials: 'include',
        body: JSON.stringify({ value: value.trim() }),
      });
      const data = await res.json();
      if (res.status === 401) {
        // The entered secret stays in the field while the user signs in.
        throw new Error(handleUnauthorizedResponse(data));
      }
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setMessage({ ok: true, text: `${base} saved` });
      setValues((v) => ({ ...v, [base]: '' }));
      loadShop(shopId);
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setSaving(false);
    }
  };

  const saveProfile = async () => {
    if (loadedShopId !== shopId) return;
    setSaving(true);
    const savedFields = [];
    try {
      const put = async (key, value) => {
        const res = await fetch(`${API}/api/admin/system/environment/${key}`, {
          method: 'PUT',
          headers: auth(),
          credentials: 'include',
          body: JSON.stringify({ value }),
        });
        if (res.status === 401) {
          const data = await res.json().catch(() => ({}));
          throw new Error(handleUnauthorizedResponse(data));
        }
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || errData.message || `Save failed (${res.status})`);
        }
      };
      await put(`SHOP_MODE_${shopId.toUpperCase()}`, mode);
      savedFields.push('mode');
      await put(`SHOP_LOCALES_${shopId.toUpperCase()}`, locales.join(','));
      savedFields.push('locales');
      await put(
        `SHOP_BRAND_${shopId.toUpperCase()}`,
        JSON.stringify({
          name: brand.name || undefined,
          tagline: brand.tagline || undefined,
          logoUrl: brand.logoUrl || undefined,
          primaryColor: brand.primaryColor || undefined,
        }),
      );
      savedFields.push('brand');
      setMessage({ ok: true, text: 'Shop profile saved — live on next request (no deploy)' });
      loadShop(shopId);
    } catch (e) {
      const partial = savedFields.length ? ` (already saved: ${savedFields.join(', ')})` : '';
      setMessage({ ok: false, text: `${e.message}${partial}` });
    } finally {
      setSaving(false);
    }
  };

  const toggleLocale = (l) => {
    setLocales((prev) =>
      prev.includes(l) ? prev.filter((x) => x !== l) : [...prev, l],
    );
  };

  return (
    <AdminPage
      icon={<Palette className="w-5 h-5 text-pink-400" />}
      title="White-label / Shop branding"
      description="Per-shop storefront identity + commerce mode. Saves apply on the next request — no rebuild, no redeploy, zero frontend cost (all values flow through cached middleware headers)."
    >
      <div className="mt-4 flex items-center gap-2">
        <Store className="w-4 h-4 text-neutral-400" />
        <select
          value={shopId}
          onChange={(e) => setShopId(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
        >
          {shops.map((s) => (
            <option key={s.id} value={s.id}>{s.id} ({s.mode})</option>
          ))}
        </select>
        <button
          onClick={() => loadShop(shopId)}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10"
        >
          <RefreshCw className="w-4 h-4" /> Reload
        </button>
      </div>

      <AdminMessage message={message} />

      {loading ? (
        <p className="mt-6 text-sm text-neutral-400">Loading…</p>
      ) : (
        <>
          <AdminCard title="Shop mode & languages" icon={<Store className="w-4 h-4 text-indigo-400" />}>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <label className="text-sm flex items-center gap-2">
                Mode
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white"
                >
                  <option value="full">Full commerce (Saleor)</option>
                  <option value="catalog">Catalog only (no shop engine)</option>
                </select>
              </label>
              <span className="text-sm flex items-center gap-2">
                <Globe className="w-4 h-4 text-neutral-400" /> Languages
                {['fa', 'en'].map((l) => (
                  <label key={l} className="flex items-center gap-1 text-sm">
                    <input
                      type="checkbox"
                      checked={locales.includes(l)}
                      onChange={() => toggleLocale(l)}
                      disabled={locales.length === 1 && locales.includes(l)}
                    />
                    {l === 'fa' ? 'فارسی' : 'English'}
                  </label>
                ))}
              </span>
              {locales.length === 1 && (
                <span className="text-xs text-neutral-400">Single language → clean URLs, no switcher</span>
              )}
            </div>
          </AdminCard>

          <AdminCard title="Brand" icon={<ImageIcon className="w-4 h-4 text-pink-400" />}>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                ['name', 'Shop name'],
                ['tagline', 'Tagline'],
                ['logoUrl', 'Logo URL (upload art in CMS → Media, paste URL)'],
                ['primaryColor', 'Primary color (e.g. #7c3aed)'],
              ].map(([field, label]) => (
                <label key={field} className="text-sm block">
                  <span className="text-neutral-400">{label}</span>
                  <input
                    value={brand[field] || ''}
                    onChange={(e) => setBrand((b) => ({ ...b, [field]: e.target.value }))}
                    placeholder={profile?.brand?.[field] || ''}
                    className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white"
                  />
                </label>
              ))}
            </div>
            <button
              onClick={saveProfile}
              disabled={saving || loadedShopId !== shopId}
              className="mt-4 flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-500/20 border border-indigo-500/30 text-sm text-indigo-200 hover:bg-indigo-500/30 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> Save mode, languages & brand
            </button>
          </AdminCard>

          <AdminCard title="Per-shop secrets & URLs" icon={<KeyRound className="w-4 h-4 text-amber-400" />}>
            <p className="text-xs text-neutral-400 mt-1">
              Stored as <code>{'<BASE>_<SHOP>'}</code> in the secret store (masked here, instant
              broadcast to all workers). Empty = falls back to the global value.
            </p>
            <div className="mt-3 space-y-3">
              {SECRET_FIELDS.map((f) => (
                <div key={f.key} className="flex flex-wrap items-center gap-2">
                  <span className="text-sm w-48">
                    {f.label}
                    {isSet(f.key) && <span className="ml-2 text-xs text-emerald-400">● set</span>}
                  </span>
                  <input
                    type={f.secret ? 'password' : 'text'}
                    value={values[f.key] || ''}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    placeholder={isSet(f.key) ? '(set — enter new value to rotate)' : f.hint}
                    className="flex-1 min-w-[220px] bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white"
                  />
                  <button
                    onClick={() => saveSecret(f.key)}
                    disabled={saving || loadedShopId !== shopId || !values[f.key]?.trim()}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10 disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              ))}
            </div>
          </AdminCard>
        </>
      )}
    </AdminPage>
  );
}
