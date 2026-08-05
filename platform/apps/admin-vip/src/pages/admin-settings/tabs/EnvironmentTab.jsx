import React, { useState, useEffect } from 'react';
import { Key, Save, RefreshCw } from 'lucide-react';

const API = import.meta.env.VITE_ADMIN_API_URL || '';
const auth = () => ({ 
  Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 
  'Content-Type': 'application/json'
});

export default function EnvironmentTab() {
  const [settings, setSettings] = useState({
    SALEOR_ADMIN_AUTH_TOKEN: '',
    SALEOR_WEBHOOK_SECRET: '',
    STRAPI_API_TOKEN: ''
  });
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/admin/system/environment`, { headers: auth() });
      if (res.ok) {
        const data = await res.json();
        setSettings(data);
      }
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/admin/system/environment`, {
        method: 'POST',
        headers: auth(),
        body: JSON.stringify(settings)
      });
      if (res.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (e) {
      console.error(e);
    }
    setSaving(false);
  };

  const handleChange = (field, value) => {
    setSettings(prev => ({
      ...prev,
      [field]: value
    }));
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
        <button onClick={fetchSettings} className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-neutral-300 hover:bg-white/10">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <div className="space-y-4">
        {Object.entries(settings).map(([key, value]) => (
          <div key={key} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 mb-2">
              <Key className="w-4 h-4 text-indigo-400" />
              <label className="text-sm font-medium text-white">{key}</label>
            </div>
            <input
              type="password"
              value={value}
              onChange={(e) => handleChange(key, e.target.value)}
              className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              placeholder={`Enter ${key.replace(/_/g, ' ').toLowerCase()}`}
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

        {saveSuccess && (
          <span className="text-sm text-emerald-400">Settings saved successfully</span>
        )}
      </div>
    </div>
  );
}

export default EnvironmentTab;