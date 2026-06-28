// src/services/abTestingApi.js
const API_BASE = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';

export async function fetchABTests(projectId, pluginId, status) {
  const params = new URLSearchParams();
  if (projectId) params.append('projectId', projectId);
  if (pluginId) params.append('pluginId', pluginId);
  if (status) params.append('status', status);
  const url = `${API_BASE}/ab-tests?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to fetch tests');
  const data = await res.json();
  return data.tests || [];
}

export async function createABTest(testData) {
  const res = await fetch(`${API_BASE}/ab-tests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(testData),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.test;
}

export async function updateABTest(id, updates) {
  const res = await fetch(`${API_BASE}/ab-tests/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.test;
}

export async function patchABTestStatus(id, status) {
  const res = await fetch(`${API_BASE}/ab-tests/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.test;
}

export async function deleteABTest(id) {
  const res = await fetch(`${API_BASE}/ab-tests/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(await res.text());
  return true;
}

export async function resolveVariant(testId, userId) {
  const res = await fetch(`${API_BASE}/ab-tests/resolve?testId=${testId}&userId=${encodeURIComponent(userId)}`);
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  return data.variantId;
}

export async function trackImpression(testId, variantId) {
  return fetch(`${API_BASE}/ab-tests/${testId}/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variantId, conversion: false }),
  }).then(r => r.ok);
}

export async function trackConversion(testId, variantId) {
  return fetch(`${API_BASE}/ab-tests/${testId}/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variantId, conversion: true }),
  }).then(r => r.ok);
}

export async function fetchTestStats(testId) {
  const res = await fetch(`${API_BASE}/ab-tests/${testId}/stats`);
  if (!res.ok) throw new Error('Failed to fetch stats');
  const data = await res.json();
  return data.stats;
}