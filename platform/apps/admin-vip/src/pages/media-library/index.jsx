import React, { useState, useEffect, useRef } from 'react';
import { Image as ImageIcon, Upload, Trash2, Copy, Check, RefreshCw, Store } from 'lucide-react';
import { AdminPage, AdminMessage } from 'components/AdminShell';
import { getAccessToken } from 'services/authStore';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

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
  const itemsAbortRef = useRef(null);

  const loadShops = async (signal) => {
    try {
      const res = await fetch(`${API}/api/admin/system/shops`, {
        headers: auth(),
        signal,
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Unauthorized — please sign in again');
        }
        throw new Error(`Failed to load shops (${res.status})`);
      }
      const list = await res.json();
      const arr = Array.isArray(list) ? list : [];
      setShops(arr);
      if (arr.length && !shopId) {
        setShopId(arr[0].id);
      } else if (!arr.length) {
        setLoading(false);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setMessage({ ok: false, text: err.message || 'Failed to load shops' });
      setLoading(false);
    }
  };

  const loadItems = async (id) => {
    if (!id) return;
    if (itemsAbortRef.current) {
      itemsAbortRef.current.abort();
    }
    const controller = new AbortController();
    itemsAbortRef.current = controller;
    const { signal } = controller;

    setLoading(true);
    try {
      const res = await fetch(`${API}/api/media/assets?limit=100`, {
        headers: { ...auth(), 'x-pixelstack-shop': id },
        signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Unauthorized — please sign in again');
        }
        throw new Error(data.error || `Failed to load media (${res.status})`);
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setBucket(data.bucket || '');
    } catch (err) {
      if (err.name === 'AbortError') return;
      setMessage({ ok: false, text: err.message || 'Failed to load media' });
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadShops(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    loadItems(shopId);
    return () => {
      if (itemsAbortRef.current) {
        itemsAbortRef.current.abort();
      }
    };
  }, [shopId]);

  const upload = async (e) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      for (const f of files) fd.append('files', f);
      const res = await fetch(`${API}/api/media/assets`, {
        method: 'POST',
        headers: { ...auth(), 'x-pixelstack-shop': shopId },
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error('Unauthorized — please sign in again');
        }
        throw new Error(data.error || `Upload failed (${res.status})`);
      }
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
    try {
      const res = await fetch(`${API}/api/media/assets/${row.id}`, {
        method: 'DELETE',
        headers: { ...auth(), 'x-pixelstack-shop': shopId },
      });
      if (res.ok) {
        loadItems(shopId);
      } else if (res.status === 401) {
        setMessage({ ok: false, text: 'Unauthorized — please sign in again' });
      } else {
        const data = await res.json().catch(() => ({}));
        setMessage({ ok: false, text: data.error || `Delete failed (${res.status})` });
      }
    } catch (err) {
      setMessage({ ok: false, text: err.message || 'Delete failed' });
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
    <AdminPage
      wide
      icon={<ImageIcon className="w-5 h-5 text-sky-400" />}
      title="Media library"
      description="This shop's own media — isolated per shop, stored in its MinIO bucket. Copy a URL and paste it into catalog items or brand logo."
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

      <AdminMessage message={message} />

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
    </AdminPage>
  );
}
