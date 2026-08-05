import React, { useState, useEffect } from 'react';
import { Shield, Save } from 'lucide-react';

const EnvironmentSettings = () => {
  const [envVars, setEnvVars] = useState({
    SALEOR_ADMIN_AUTH_TOKEN: '',
    SALEOR_WEBHOOK_SECRET: '',
    STRAPI_API_TOKEN: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [isEditing, setIsEditing] = useState({});
  const [originalValues, setOriginalValues] = useState({});

  const API = import.meta.env.VITE_ADMIN_API_URL || '';
  const auth = () => ({
    Authorization: `Bearer ${sessionStorage.getItem('pixelstack_admin_token')}`, 
    'Content-Type': 'application/json'
  });

  // Fetch current environment variables
  const fetchEnvVars = async () => {
    try {
      const res = await fetch(`${API}/api/admin/system/environment`, { headers: auth() });
      if (res.ok) {
        const data = await res.json();
        if (data && data.envVars) {
          setEnvVars(data.envVars);
          setOriginalValues(data.envVars);
        }
      }
    } catch (e) {
      console.error('Failed to fetch environment variables:', e);
    }
  };

  useEffect(() => {
    fetchEnvVars();
  }, []);

  const handleInputChange = (key, value) => {
    setEnvVars(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async (key) => {
    setLoading(true);
    setMessage(null);
    
    try {
      const res = await fetch(`${API}/api/admin/system/environment/${key}`, {
        method: 'PUT',
        headers: auth(),
        body: JSON.stringify({ value: envVars[key] })
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setMessage({ type: 'success', text: data.message || `${key} updated successfully` });
        setIsEditing(prev => ({ ...prev, [key]: false }));
        setOriginalValues(prev => ({ ...prev, [key]: envVars[key] }));
      } else {
        setMessage({ type: 'error', text: data.error || `Failed to update ${key}` });
      }
    } catch (e) {
      setMessage({ type: 'error', text: `Error updating ${key}: ${e.message}` });
    }
    
    setLoading(false);
  };

  const handleCancel = (key) => {
    setEnvVars(prev => ({ ...prev, [key]: originalValues[key] }));
    setIsEditing(prev => ({ ...prev, [key]: false }));
  };

  const formatKeyName = (key) => {
    return key.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim();
  };

  const getInputType = (key) => {
    if (key.toLowerCase().includes('token') || key.toLowerCase().includes('secret')) {
      return 'password';
    }
    return 'text';
  };

  const isValueChanged = (key) => {
    return envVars[key] !== originalValues[key];
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">Environment Variables</h2>
        <p className="text-neutral-500 text-sm mt-1">
          Manage critical environment variables for Saleor and Strapi integration.
        </p>
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg text-sm ${message.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' : 'bg-red-500/10 border border-red-500/20 text-red-300'}`}>{message.text}</div>
      )}

      <div className="rounded-xl border border-white/10 bg-white/[0.03]">
        <div className="px-4 py-3 border-b border-white/10 bg-white/[0.02]">
          <h3 className="text-sm font-medium text-neutral-300">Variable Settings</h3>
        </div>
        <div className="divide-y divide-white/5">
          {Object.entries(envVars).map(([key, value]) => (
            <div key={key} className="p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-neutral-300 mb-1">
                    {formatKeyName(key)}
                  </label>
                  <div className="text-xs text-neutral-500 mb-3">
                    {key === 'SALEOR_ADMIN_AUTH_TOKEN' && 'Saleor admin authentication token for GraphQL API access'}
                    {key === 'SALEOR_WEBHOOK_SECRET' && 'Secret for Saleor webhook authentication'}
                    {key === 'STRAPI_API_TOKEN' && 'API token for Strapi CMS integration'}
                  </div>
                  {isEditing[key] ? (
                    <div className="mt-2">
                      <input
                        type={getInputType(key)}
                        value={value}
                        onChange={(e) => handleInputChange(key, e.target.value)}
                        placeholder={`Enter ${formatKeyName(key)}...`}
                        className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-lg text-sm text-white placeholder-neutral-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all font-mono"
                      />
                      <div className="text-xs text-neutral-500 mt-1">
                        Current value: {value ? (value.length > 20 ? `${value.substring(0, 10)}...${value.substring(value.length - 10)}` : value) : '(empty)'}
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-neutral-400 font-mono">
                      {value ? (value.length > 20 ? `${value.substring(0, 10)}...${value.substring(value.length - 10)}` : value) : '(empty)'}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {isEditing[key] ? (
                    <>
                      <button
                        onClick={() => handleSave(key)}
                        disabled={!isValueChanged(key) || loading}
                        className="inline-flex items-center gap-2 px-3 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-indigo-500/20"
                      >
                        {loading ? (
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <Save size={16} />
                        )}
                        Save
                      </button>
                      <button
                        onClick={() => handleCancel(key)}
                        disabled={loading}
                        className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-400 hover:bg-white/10 hover:text-white transition-colors"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => setIsEditing(prev => ({ ...prev, [key]: true }))}
                      className="inline-flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:bg-white/10 hover:text-white transition-colors"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Shield size={16} className="text-amber-400" />
          <h3 className="text-sm font-medium text-amber-300">Security Notice</h3>
        </div>
        <p className="text-xs text-neutral-400">
          These environment variables contain sensitive authentication tokens and secrets. 
          Only edit these values if you have the necessary permissions. 
          Changes will affect API integrations for Saleor and Strapi services.
        </p>
      </div>
    </div>
  );
};

export default EnvironmentSettings;