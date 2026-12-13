import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Download, Upload, Trash2, Plus, CheckCircle, XCircle, FileUp } from 'lucide-react';

const API = import.meta.env.VITE_ADMIN_API_URL || '';

export default function BackupsTab() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [restoring, setRestoring] = useState(null);
  const [confirmRestore, setConfirmRestore] = useState(null);
  const [confirmText, setConfirmText] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const fileInputRef = useRef(null);

  const auth = () => {
    const token = sessionStorage.getItem('pixelstack_admin_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchBackups = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/system/backups`, { headers: auth() });
      if (res.ok) setBackups(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchBackups(); }, [fetchBackups]);

  const createBackup = async () => {
    setCreating(true);
    setStatusMsg({ type: 'info', text: 'Backup in progress...' });
    try {
      const res = await fetch(`${API}/api/admin/system/backups`, { method: 'POST', headers: auth() });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg({ type: 'success', text: `Backup created: ${data.id}` });
        fetchBackups();
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Backup failed' });
      }
    } catch (e) {
      setStatusMsg({ type: 'error', text: 'Backup failed: ' + e.message });
    }
    setCreating(false);
  };

  const uploadBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setStatusMsg({ type: 'info', text: `Uploading ${file.name}...` });
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${API}/api/admin/system/backups/upload`, {
        method: 'POST',
        headers: auth(),
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg({ type: 'success', text: `Imported: ${data.id}` });
        fetchBackups();
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Upload failed' });
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Upload failed: ' + err.message });
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const restoreBackup = async (id) => {
    if (confirmText !== 'RESTORE') return;
    setRestoring(id);
    setStatusMsg({ type: 'info', text: `Restoring from ${id}...` });
    try {
      const res = await fetch(`${API}/api/admin/system/backups/${id}/restore`, {
        method: 'POST',
        headers: auth(),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatusMsg({ type: 'success', text: `Restored from ${id}` });
      } else {
        setStatusMsg({ type: 'error', text: data.error || 'Restore failed' });
      }
    } catch (e) {
      setStatusMsg({ type: 'error', text: 'Restore failed: ' + e.message });
    }
    setRestoring(null);
    setConfirmRestore(null);
    setConfirmText('');
  };

  const deleteBackup = async (id) => {
    try {
      const res = await fetch(`${API}/api/admin/system/backups/${id}`, { method: 'DELETE', headers: auth() });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Delete failed: ${res.status}`);
      }
      fetchBackups();
    } catch (e) {
      setStatusMsg({ type: 'error', text: e.message || 'Delete failed' });
    }
  };

  const downloadBackup = async (backup) => {
    try {
      const res = await fetch(`${API}/api/admin/system/backups/${backup.id}/download`, { headers: auth() });
      if (!res.ok) throw new Error(`Download failed: ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pixelstack-backup-${backup.id}.tar.gz`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setStatusMsg({ type: 'error', text: e.message || 'Download failed' });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-xl font-semibold text-white">System Backups</h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-500 disabled:opacity-50 w-full sm:w-auto"
          >
            <FileUp className="w-4 h-4" />
            {uploading ? 'Uploading...' : 'Import Backup'}
          </button>
          <input ref={fileInputRef} type="file" accept=".tar.gz,.tgz" className="hidden" onChange={uploadBackup} />
          <button
            onClick={createBackup}
            disabled={creating}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 disabled:opacity-50 w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'Creating...' : 'Create Backup'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className={`px-4 py-3 rounded-lg text-sm ${
          statusMsg.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' :
          statusMsg.type === 'error' ? 'bg-red-500/10 border border-red-500/20 text-red-300' :
          'bg-blue-500/10 border border-blue-500/20 text-blue-300'
        }`}>
          {statusMsg.text}
        </div>
      )}

      {loading ? (
        <div className="text-center py-8 text-neutral-500">Loading backups...</div>
      ) : backups.length === 0 ? (
        <div className="text-center py-12 text-neutral-500">
          No backups yet. Click "Create Backup" to start, or "Import Backup" to upload an existing tar.gz file.
        </div>
      ) : (
        <div className="space-y-3">
          {backups.map((backup) => (
            <div key={backup.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between flex-wrap gap-3 mb-3">
                <div>
                  <div className="text-sm font-medium text-white">{backup.name}</div>
                  <div className="text-xs text-neutral-500">{new Date(backup.createdAt).toLocaleString()} — {backup.sizeHuman}</div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => downloadBackup(backup)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-indigo-600/20 border border-indigo-500/30 text-xs text-indigo-300 hover:bg-indigo-600/30"
                  >
                    <Download className="w-3 h-3" /> Download
                  </button>
                  <button
                    onClick={() => { setConfirmRestore(backup.id); setConfirmText(''); }}
                    disabled={restoring === backup.id}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-600/20 border border-emerald-500/30 text-xs text-emerald-300 hover:bg-emerald-600/30 disabled:opacity-50"
                  >
                    <Upload className="w-3 h-3" /> Restore
                  </button>
                  <button
                    onClick={() => deleteBackup(backup.id)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-red-600/10 border border-red-500/20 text-xs text-red-400 hover:bg-red-600/20"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="flex gap-3 flex-wrap">
                {Object.entries(backup.components).map(([name, ok]) => (
                  <span key={name} className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                    ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-400'
                  }`}>
                    {ok ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {name}
                  </span>
                ))}
              </div>

              {/* Restore confirmation */}
              {confirmRestore === backup.id && (
                <div className="mt-4 p-4 rounded-lg bg-red-500/5 border border-red-500/20">
                  <p className="text-sm text-red-300 mb-2">Type <strong>RESTORE</strong> to confirm. This will DROP and recreate all databases.</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="Type RESTORE"
                      className="flex-1 min-w-32 px-3 py-1.5 rounded-md bg-white/5 border border-white/10 text-sm text-white placeholder-neutral-500"
                    />
                    <button
                      onClick={() => restoreBackup(backup.id)}
                      disabled={confirmText !== 'RESTORE' || restoring === backup.id}
                      className="px-4 py-1.5 rounded-md bg-red-600 text-white text-sm disabled:opacity-50"
                    >
                      {restoring === backup.id ? 'Restoring...' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => { setConfirmRestore(null); setConfirmText(''); }}
                      className="px-4 py-1.5 rounded-md bg-white/5 border border-white/10 text-sm text-neutral-400"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
