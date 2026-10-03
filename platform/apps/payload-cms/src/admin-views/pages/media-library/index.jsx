import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, Upload, Trash2, Copy, Check, RefreshCw, Store } from 'lucide-react';

const API = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_CUSTOM_API_URL) || '' || '';
const auth = () => ({
  Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`,
});

export default function MediaLibrary() {
  const [shops, setShops] = useState([]);
  const [shopId, setShopId] = useState('');
  const [items, setItems] = useState([]);
  const [bucket, setBucket] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(null);
  const [message, setMessage] = useState(null);
  const fileRef = useRef(null);

  const loadShops = async () => {
    const res = await fetch(`${API}/api/admin/system/shops`, { headers: auth() });
    const list = await res.json();
    const arr = Array.isArray(list) ? list : [];
    setShops(arr);
    if (arr.length && !shopId) setShopId(arr[0].id);
  };

  const loadItems = async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/media/assets?limit=100`, {
        headers: { ...auth(), 'x-pixelstack-shop': id },
      });
      const data = await res.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setBucket(data.bucket || '');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadShops(); }, []);
  useEffect(() => { loadItems(shopId); }, [shopId]);

  const upload = async (e) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      const res = await fetch(`${API}/api/media/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 'x-pixelstack-shop': shopId },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      const failed = (data.items || []).filter((i) => i.error);
      setMessage(
        failed.length
          ? { ok: false, text: failed.map((f) => `${f.name}: ${f.error}`).join('; ') }
          : { ok: true, text: `${(data.items || []).length} file(s) uploaded` },
      );
      loadItems(shopId);
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const remove = async (row) => {
    if (!window.confirm(`Delete this file?\n${row.key}`)) return;
    const res = await fetch(`${API}/api/media/assets/${row.id}`, {
      method: 'DELETE',
      headers: { ...auth(), 'x-pixelstack-shop': shopId },
    });
    if (res.ok) {
      loadItems(shopId);
    } else {
      setMessage({ ok: false, text: 'Delete failed' });
    }
  };

  const copy = async (url, id) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setMessage({ ok: false, text: 'Copy failed — select the URL manually' });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto text-neutral-200">
      <h1 className="text-xl font-bold text-white flex items-center gap-2">
        <ImageIcon className="w-5 h-5 text-sky-400" /> Media library
      </h1>
      <p className="text-sm text-neutral-400 mt-1">
        This shop's own media — isolated per shop, stored in its MinIO bucket.
        Copy a URL and paste it into catalog items or brand logo. No Strapi needed.
      </p>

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
          onClick={() => loadItems(shopId)}
          className="flex items-center gap-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm hover:bg-white/10"
        >
          <RefreshCw className="w-4 h-4" /> Reload
        </button>
        <span className="flex-1" />
        {bucket && <span className="text-xs text-neutral-500 font-mono">{bucket}</span>}
        <input ref={fileRef} type="file" multiple accept="image/*,video/mp4,video/webm" onChange={upload} className="hidden" />
        <button
          onClick={() => fileRef.current && fileRef.current.click()}
          disabled={uploading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500/20 border border-sky-500/30 text-sm text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
        >
          <Upload className="w-4 h-4" /> {uploading ? 'Uploading…' : 'Upload'}
        </button>
      </div>

      {message && (
        <div className={`mt-3 text-sm px-3 py-2 rounded-lg ${message.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
          {message.text}
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-neutral-400">Loading…</p>
      ) : items.length === 0 ? (
        <p className="mt-6 text-sm text-neutral-500">No files yet — upload the first one.</p>
      ) : (
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {items.map((row) => (
            <div key={row.id} className="bg-white/[0.03] border border-white/10 rounded-xl overflow-hidden">
              <div className="aspect-square bg-black/30 flex items-center justify-center overflow-hidden">
                {row.mime && row.mime.startsWith('image/') ? (
                  <img src={row.url} alt={row.alt || row.key} loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <span className="text-xs text-neutral-500 font-mono px-2 break-all">{row.key}</span>
                )}
              </div>
              <div className="p-2 flex items-center gap-1">
                <button onClick={() => copy(row.url, row.id)} className="p-1.5 rounded hover:bg-white/10" title="Copy URL">
                  {copied === row.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-neutral-300" />}
                </button>
                <button onClick={() => remove(row)} className="p-1.5 rounded hover:bg-white/10" title="Delete">
                  <Trash2 className="w-4 h-4 text-red-400" />
                </button>
                <span className="ml-auto text-[10px] text-neutral-500">
                  {row.size ? `${(row.size / 1024).toFixed(0)}kB` : ''}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
