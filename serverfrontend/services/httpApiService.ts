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
