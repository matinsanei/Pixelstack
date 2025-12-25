import { DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent } from '../types';

// --- HTTP API Service (real backend integration placeholder) ---
// Endpoints are examples and should be adjusted to your backend API.

const safeJson = async (res: Response) => {
  if (!res.ok) throw new Error(`HTTP ${res.status} - ${res.statusText}`);
  return res.json();
};

export const fetchContainers = async (): Promise<DockerContainer[]> => {
  const res = await fetch('/api/containers');
  return safeJson(res);
};

export const fetchLogs = async (): Promise<LogEntry[]> => {
  const res = await fetch('/api/logs');
  return safeJson(res);
};

export const fetchApiRequests = async (): Promise<ApiRequest[]> => {
  const res = await fetch('/api/requests');
  return safeJson(res);
};

export const fetchDatabaseStatus = async (): Promise<DatabaseStatus> => {
  const res = await fetch('/api/db/status');
  return safeJson(res);
};

export const fetchSecurityEvents = async (): Promise<SecurityEvent[]> => {
  const res = await fetch('/api/security/events');
  return safeJson(res);
};

// --- Setup related HTTP calls ---
export const fetchEnvFile = async (): Promise<{ filename: string; content: string }> => {
  const res = await fetch('/api/setup/env');
  return safeJson(res);
};

export const writeEnvFile = async (content: string) => {
  const res = await fetch('/api/setup/env', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  return safeJson(res);
};

export const restartSystem = async (scope: string) => {
  const res = await fetch('/api/setup/restart', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope }),
  });
  return safeJson(res);
};

// --- Certificate endpoints (placeholders for real backend) ---
export const fetchCertificates = async (): Promise<Array<{ id: string; name: string; issuedTo: string; expiresAt: string; valid: boolean }>> => {
  const res = await fetch('/api/setup/certificates');
  return safeJson(res);
};

export const uploadCertificate = async (name: string, content: string) => {
  const res = await fetch('/api/setup/certificates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, content }),
  });
  return safeJson(res);
};

export const validateCertificate = async (id: string) => {
  const res = await fetch(`/api/setup/certificates/${encodeURIComponent(id)}/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  return safeJson(res);
};

// --- System / prerequisites (placeholders) ---
export const fetchSystemPrereqs = async (): Promise<{ os: string; cpuCores: number; ramGB: number; storageGB: number; dockerVersion: string }> => {
  const res = await fetch('/api/setup/system/prereqs');
  return safeJson(res);
};

export const fetchSystemMetrics = async (): Promise<{ cpuUsagePercent: number; ramUsagePercent: number; diskUsagePercent: number; loadAvg: string }> => {
  const res = await fetch('/api/setup/system/metrics');
  return safeJson(res);
};

export const fetchServiceAccessPoints = async (): Promise<Array<{ id: string; category: string; name: string; url: string; description: string }>> => {
  const res = await fetch('/api/setup/services');
  return safeJson(res);
};
