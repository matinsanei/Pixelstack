import React, { useState, useEffect } from 'react';
import { LayoutGrid, Plus, Pencil, Trash2, Save, X, RefreshCw, Store, Eye, EyeOff, Receipt } from 'lucide-react';
import { AdminPage, AdminMessage } from 'components/AdminShell';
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

const emptyForm = {
  slug: '',
  nameFa: '',
  nameEn: '',
  descFa: '',
  descEn: '',
  price: '',
  currency: 'IRT',
  images: '',
  category: '',
  sortOrder: 0,
  active: true,
};

function toForm(row) {
  return {
    slug: row.slug || '',
    nameFa: row.names?.fa || '',
    nameEn: row.names?.en || '',
    descFa: row.descriptions?.fa || '',
    descEn: row.descriptions?.en || '',
    price: row.price ?? '',
    currency: row.currency || 'IRT',
    images: (Array.isArray(row.images) ? row.images : []).join('\n'),
    category: row.category || '',
    sortOrder: row.sort_order ?? row.sortOrder ?? 0,
    active: row.active !== false,
  };
}

function toPayload(form) {
  return {
    slug: form.slug.trim(),
    names: { ...(form.nameFa.trim() ? { fa: form.nameFa.trim() } : {}), ...(form.nameEn.trim() ? { en: form.nameEn.trim() } : {}) },
    descriptions: { ...(form.descFa.trim() ? { fa: form.descFa.trim() } : {}), ...(form.descEn.trim() ? { en: form.descEn.trim() } : {}) },
    price: form.price === '' ? null : String(form.price),
    currency: form.currency || 'IRT',
    images: form.images.split('\n').map((s) => s.trim()).filter(Boolean),
    category: form.category.trim() || null,
    sortOrder: parseInt(form.sortOrder, 10) || 0,
    active: !!form.active,
  };
}

export default function CatalogManagement() {
  const [shops, setShops] = useState([]);
  const [shopId, setShopId] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null | 'new' | row
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [tab, setTab] = useState('items');
  const [orders, setOrders] = useState([]);
  const [orderStatus, setOrderStatus] = useState('');

  const loadShops = async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/shops`, { headers: auth(), credentials: 'include' });
      if (await handleUnauthorized(res, setMessage)) return;
      if (!res.ok) throw new Error('Failed to load shops');
      const list = await res.json();
      const arr = Array.isArray(list) ? list : [];
      setShops(arr);
      if (arr.length && !shopId) setShopId(arr[0].id);
      else if (arr.length === 0) setLoading(false);
    } catch (e) {
      setMessage({ ok: false, text: e.message || 'Failed to load shops' });
      setLoading(false);
    }
  };

  const loadItems = async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/catalog?shop=${encodeURIComponent(id)}`, { headers: auth(), credentials: 'include' });
      if (await handleUnauthorized(res, setMessage)) return;
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadShops(); }, []);
  useEffect(() => { loadItems(shopId); }, [shopId]);
  useEffect(() => { if (tab === 'orders') loadOrders(); }, [tab, shopId, orderStatus]);

  const loadOrders = async () => {
    if (!shopId) return;
    const q = new URLSearchParams({ shop: shopId });
    if (orderStatus) q.set('status', orderStatus);
    const res = await fetch(`${API}/api/admin/catalog/orders/list?${q.toString()}`, { headers: auth(), credentials: 'include' });
    if (await handleUnauthorized(res, setMessage)) return;
    const data = await res.json();
    setOrders(Array.isArray(data.items) ? data.items : []);
  };

  const openNew = () => {
    setEditing('new');
    setForm(emptyForm);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm(toForm(row));
  };

  const save = async () => {
    if (!form.slug.trim()) {
      setMessage({ ok: false, text: 'Slug is required' });
      return;
    }
    setSaving(true);
    try {
      const isNew = editing === 'new';
      const url = isNew
        ? `${API}/api/admin/catalog?shop=${encodeURIComponent(shopId)}`
        : `${API}/api/admin/catalog/${editing.id}?shop=${encodeURIComponent(shopId)}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PATCH',
        headers: auth(),
        credentials: 'include',
        body: JSON.stringify(toPayload(form)),
      });
      const data = await res.json();
      if (res.status === 401) {
        // The draft stays in the form while we send the user to sign in.
        throw new Error(handleUnauthorizedResponse(data));
      }
      if (!res.ok) throw new Error(data.error || 'Save failed');
      setMessage({ ok: true, text: isNew ? 'Item created' : 'Item updated' });
      setEditing(null);
      loadItems(shopId);
    } catch (e) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete "${row.slug}"?`)) return;
    const res = await fetch(
      `${API}/api/admin/catalog/${row.id}?shop=${encodeURIComponent(shopId)}`,
      { method: 'DELETE', headers: auth(), credentials: 'include' },
    );
    if (res.status === 401) {
      const body = await res.json().catch(() => null);
      setMessage({ ok: false, text: handleUnauthorizedResponse(body) });
      return;
    }
    if (res.ok) {
      setMessage({ ok: true, text: 'Deleted' });
      loadItems(shopId);
    } else {
      setMessage({ ok: false, text: 'Delete failed' });
    }
  };

  const set = (field) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [field]: v }));
  };

  const inputCls = 'w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white';

  return (
    <AdminPage
      wide
      icon={<LayoutGrid className="w-5 h-5 text-emerald-400" />}
      title="Catalog items"
      description={<>Showcase content for <strong>catalog-mode</strong> shops (no Saleor engine needed). Images: upload art in CMS → Media, paste URLs below (one per line).</>}
    >

      <div className="mt-4 flex items-center gap-2">
        <div className="flex rounded-lg overflow-hidden border border-white/10">
          {['items', 'orders'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm ${tab === t ? 'bg-white/10 text-white' : 'text-neutral-400 hover:bg-white/5'}`}
            >
              {t === 'items' ? 'Items' : 'Orders'}
            </button>
          ))}
        </div>
        <Store className="w-4 h-4 text-neutral-400 ml-2" />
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
          onClick={() => loadItems(shopId)}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10"
        >
          <RefreshCw className="w-4 h-4" /> Reload
        </button>
        <span className="flex-1" />
        {tab === 'items' && (
          <button
            onClick={openNew}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-sm text-emerald-200 hover:bg-emerald-500/30"
          >
            <Plus className="w-4 h-4" /> New item
          </button>
        )}
      </div>

      <AdminMessage message={message} />

      {tab === 'orders' ? (
        <div className="mt-4">
          <div className="flex items-center gap-2 mb-3">
            <Receipt className="w-4 h-4 text-neutral-400" />
            <select
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white"
            >
              <option value="">All statuses</option>
              {['pending', 'confirmed', 'processing', 'delivered', 'cancelled', 'refunded'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <span className="text-xs text-neutral-500">Status changes live in Orders management</span>
          </div>
          <div className="overflow-x-auto bg-white/[0.03] border border-white/10 rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-400 border-b border-white/10">
                  <th className="px-4 py-2">Order</th>
                  <th className="px-4 py-2">Customer</th>
                  <th className="px-4 py-2">Items</th>
                  <th className="px-4 py-2">Total</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Payment</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const meta = o.metadata || {};
                  const cust = meta.customer || {};
                  const lines = Array.isArray(meta.items) ? meta.items : [];
                  return (
                    <tr key={o.id} className="border-b border-white/5 hover:bg-white/[0.02] align-top">
                      <td className="px-4 py-2 font-mono text-xs">
                        {o.orderNumber}
                        <div className="text-neutral-500">{o.createdAt ? new Date(o.createdAt).toLocaleString('fa-IR') : ''}</div>
                      </td>
                      <td className="px-4 py-2">
                        <div>{cust.name || '—'}</div>
                        <div className="text-xs text-neutral-400" dir="ltr">{cust.phone || ''}</div>
                        {cust.address && <div className="text-xs text-neutral-500 max-w-[220px]">{cust.address}</div>}
                        {cust.note && <div className="text-xs text-amber-300/80">Note: {cust.note}</div>}
                      </td>
                      <td className="px-4 py-2 text-xs">
                        {lines.map((l, i) => (
                          <div key={i}>{l.name} × {l.quantity}</div>
                        ))}
                      </td>
                      <td className="px-4 py-2 whitespace-nowrap">{o.totalAmount} {o.currency}</td>
                      <td className="px-4 py-2"><span className="text-xs px-2 py-0.5 rounded-full bg-white/5 border border-white/10">{o.status}</span></td>
                      <td className="px-4 py-2"><span className="text-xs px-2 py-0.5 rounded-full bg-white/5 border border-white/10">{o.paymentStatus}</span></td>
                    </tr>
                  );
                })}
                {!orders.length && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-500">No catalog orders yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : loading ? (
        <p className="mt-6 text-sm text-neutral-400">Loading…</p>
      ) : (
        <div className="mt-4 overflow-x-auto bg-white/[0.03] border border-white/10 rounded-xl">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-400 border-b border-white/10">
                <th className="px-4 py-2">Slug</th>
                <th className="px-4 py-2">Name (fa)</th>
                <th className="px-4 py-2">Price</th>
                <th className="px-4 py-2">Category</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2 w-28">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                  <td className="px-4 py-2 font-mono text-xs">{row.slug}</td>
                  <td className="px-4 py-2">{row.names?.fa || row.names?.en || '—'}</td>
                  <td className="px-4 py-2">{row.price ?? '—'}</td>
                  <td className="px-4 py-2">{row.category || '—'}</td>
                  <td className="px-4 py-2">
                    {row.active
                      ? <span className="inline-flex items-center gap-1 text-emerald-400 text-xs"><Eye className="w-3 h-3" /> live</span>
                      : <span className="inline-flex items-center gap-1 text-neutral-500 text-xs"><EyeOff className="w-3 h-3" /> hidden</span>}
                  </td>
                  <td className="px-4 py-2">
                    <button onClick={() => openEdit(row)} className="p-1.5 rounded hover:bg-white/10" title="Edit">
                      <Pencil className="w-4 h-4 text-indigo-300" />
                    </button>
                    <button onClick={() => remove(row)} className="p-1.5 rounded hover:bg-white/10" title="Delete">
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </td>
                </tr>
              ))}
              {!items.length && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-500">No items yet — create the first one.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50" onClick={() => setEditing(null)}>
          <div
            className="bg-[#141417] border border-white/10 rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-white">{editing === 'new' ? 'New item' : `Edit ${editing.slug}`}</h2>
              <button onClick={() => setEditing(null)} className="p-1 rounded hover:bg-white/10"><X className="w-5 h-5" /></button>
            </div>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="text-sm block">Slug (URL) *
                <input value={form.slug} onChange={set('slug')} dir="ltr" className={`${inputCls} mt-1 font-mono`} placeholder="cheesecake-slice" />
              </label>
              <label className="text-sm block">Category
                <input value={form.category} onChange={set('category')} className={`${inputCls} mt-1`} placeholder="desserts" />
              </label>
              <label className="text-sm block">Name (fa)
                <input value={form.nameFa} onChange={set('nameFa')} className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm block">Name (en)
                <input value={form.nameEn} onChange={set('nameEn')} dir="ltr" className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm block col-span-1 md:col-span-2">Description (fa)
                <textarea value={form.descFa} onChange={set('descFa')} rows={2} className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm block col-span-1 md:col-span-2">Description (en)
                <textarea value={form.descEn} onChange={set('descEn')} rows={2} dir="ltr" className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm block">Price (empty = no price shown)
                <input value={form.price} onChange={set('price')} dir="ltr" className={`${inputCls} mt-1`} placeholder="85000" />
              </label>
              <label className="text-sm block">Currency
                <input value={form.currency} onChange={set('currency')} dir="ltr" className={`${inputCls} mt-1`} placeholder="IRT" />
              </label>
              <label className="text-sm block">Sort order
                <input value={form.sortOrder} onChange={set('sortOrder')} type="number" dir="ltr" className={`${inputCls} mt-1`} />
              </label>
              <label className="text-sm flex items-center gap-2 mt-6">
                <input type="checkbox" checked={form.active} onChange={set('active')} /> Visible in shop
              </label>
              <label className="text-sm block col-span-1 md:col-span-2">Image URLs (one per line)
                <textarea value={form.images} onChange={set('images')} rows={3} dir="ltr" className={`${inputCls} mt-1 font-mono text-xs`} placeholder="https://media…/latte-1.jpg" />
              </label>
            </div>
            <button
              onClick={save}
              disabled={saving}
              className="mt-4 flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-sm text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
            >
              <Save className="w-4 h-4" /> Save item
            </button>
          </div>
        </div>
      )}
    </AdminPage>
  );
}
