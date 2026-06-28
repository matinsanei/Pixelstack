// src/services/e2eApi.js
const API_BASE = import.meta.env.VITE_API_URL || '';

export async function healthCheck() {
  const res = await fetch(`${API_BASE}/e2e/health`);
  if (!res.ok) throw new Error('Health check failed');
  return res.json();
}

export async function readinessCheck() {
  const res = await fetch(`${API_BASE}/e2e/health/ready`);
  // 503 is acceptable (not ready) but not an error
  if (!res.ok && res.status !== 503) throw new Error('Readiness check failed');
  return res.json();
}

export async function getABHash(userId, projectId) {
  const url = `${API_BASE}/e2e/ab-hash?userId=${encodeURIComponent(userId)}&projectId=${encodeURIComponent(projectId)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('AB hash failed');
  return res.json();
}

export async function fetchPlugins() {
  const res = await fetch(`${API_BASE}/api/plugins`);
  if (!res.ok) throw new Error('Failed to fetch plugins');
  const data = await res.json();
  return data.plugins || [];
}

export async function installE2EInstance(pluginId, projectId, variant, config = {}) {
  const res = await fetch(`${API_BASE}/api/plugins/install`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pluginId, projectId, variant, config }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.instance;
}

export async function uninstallInstance(instanceId) {
  const res = await fetch(`${API_BASE}/api/plugins/install/${instanceId}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await res.text());
  return true;
}