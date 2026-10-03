// src/services/pluginApi.js
const API_BASE = (typeof process !== "undefined" && process.env.NEXT_PUBLIC_ARTEMIS_API_URL) || "" ? `${(typeof process !== "undefined" && process.env.NEXT_PUBLIC_ARTEMIS_API_URL) || ""}/api` : '/api';

/**
 * Normalize a plugin object: bring manifest fields to root level
 */
function normalizePlugin(plugin) {
  if (!plugin) return null;
  const manifest = plugin.manifest || {};
  return {
    ...plugin,                 // keep original id, sourceType, etc.
    ...manifest,               // spread all manifest fields (name, version, author, ...)
    manifest,                  // keep manifest for backward compatibility
  };
}

/**
 * Normalize array of plugins
 */
function normalizePlugins(plugins) {
  return (plugins || []).map(normalizePlugin);
}

// ========== Plugin Registry ==========
export async function fetchPlugins(filters = {}) {
  const params = new URLSearchParams(filters);
  const res = await fetch(`${API_BASE}/plugins?${params}`);
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return normalizePlugins(data.plugins);
}

export async function fetchPluginById(id) {
  const res = await fetch(`${API_BASE}/plugins/${id}`);
  if (!res.ok) throw new Error('Plugin not found');
  const data = await res.json();
  return normalizePlugin(data.plugin);
}

export async function searchPlugins(query) {
  const res = await fetch(`${API_BASE}/plugins/search/${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error('Search failed');
  const data = await res.json();
  return normalizePlugins(data.plugins);
}

// ========== Plugin Loading ==========
/**
 * Load plugin from NPM package
 * @param {string} packageName - NPM package name
 * @param {string} [version] - Optional version (e.g., "1.0.0")
 * @returns {Promise<{ success: boolean; plugin: any }>}
 */
export async function loadFromNPM(packageName, version) {
  const body = version ? { packageName, version } : { packageName };
  const res = await fetch(`${API_BASE}/plugins/load/npm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data;
}

export async function loadFromGitHub(repo, ref = 'main') {
  const res = await fetch(`${API_BASE}/plugins/load/github`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo, ref }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function loadFromLocal(manifestPath) {
  const res = await fetch(`${API_BASE}/plugins/load/local`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ manifestPath }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function uploadComponent(file, metadata = {}) {
  const formData = new FormData();
  formData.append('component', file);
  if (metadata.version) formData.append('version', metadata.version);
  if (metadata.author) formData.append('author', metadata.author);
  if (metadata.license) formData.append('license', metadata.license);
  const res = await fetch(`${API_BASE}/plugins/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ========== Instances ==========

// src/services/pluginApi.js

// src/services/pluginApi.js

export async function fetchInstances(projectId, visitorId = null, bypassCache = false) {
  let url = `${API_BASE}/plugins/instances/${projectId}`;
  const params = new URLSearchParams();
  if (visitorId) params.append('visitorId', visitorId);
  if (bypassCache) params.append('_t', Date.now()); 
  const queryString = params.toString();
  if (queryString) url += `?${queryString}`;
  
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch instances');
  const data = await res.json();
  
  let instances = data.instances;
  if (typeof instances === 'string') {
    try {
      instances = JSON.parse(instances);
    } catch (e) {
      console.error('Failed to parse instances JSON:', e);
      instances = [];
    }
  }
  return Array.isArray(instances) ? instances : [];
}

export async function installPlugin(pluginId, projectId, config = {}, variant = null) {
  const res = await fetch(`${API_BASE}/plugins/install`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pluginId, projectId, config, variant }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.instance;
}

export async function uninstallInstance(instanceId) {
  const res = await fetch(`${API_BASE}/plugins/install/${instanceId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await res.text());
  return true;
}

export async function toggleInstance(instanceId, enabled) {
  const res = await fetch(`${API_BASE}/plugins/instances/${instanceId}/toggle`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.instance;
}

export async function updateInstanceConfig(instanceId, config) {
  const res = await fetch(`${API_BASE}/plugins/instance/${instanceId}/config`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.instance;
}

// Add these functions to pluginApi.js

export async function getHealthStatus(instanceId) {
  const res = await fetch(`${API_BASE}/plugins/instances/${instanceId}/health`);
  if (!res.ok) throw new Error('Health check failed');
  const data = await res.json();
  return data;
}

export async function getABTestStatus(pluginId) {
  const res = await fetch(`${API_BASE}/plugins/${pluginId}/ab-test/status`);
  if (!res.ok) throw new Error('Failed to get A/B test status');
  const data = await res.json();
  return data;
}


// Mock function for E2E page (not used in real plugin management)
export async function getCacheService() {
  return {
    healthCheck: async () => ({ status: 'healthy' }),
    get: async () => null,
    set: async () => {},
  };
}

export async function deletePlugin(pluginId) {
  const res = await fetch(`${API_BASE}/plugins/${pluginId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await res.text());
  return true;
}

export async function refreshRegistry() {
  const res = await fetch(`${API_BASE}/plugins/refresh-registry`, {
    method: 'POST',
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data;
}

export async function getRegistryStats() {
  const res = await fetch(`${API_BASE}/plugins/registry/stats`);
  if (!res.ok) throw new Error('Failed to fetch stats');
  const data = await res.json();
  return data.stats;
}