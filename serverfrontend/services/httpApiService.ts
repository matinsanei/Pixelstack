import { DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent } from '../types';

const API_BASE = 'http://192.168.183.128:1226';

// تابع کمکی عمومی برای دریافت دیتا با ایمنی بالا
async function requestWorpen<T>(endpoint: string, defaultValue: T): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`);
    
    if (!res.ok) {
      console.warn(`[Worpen Warning] Failed to fetch ${endpoint} (Status: ${res.status})`);
      return defaultValue; // اگر سرور ارور داد، مقدار پیش‌فرض برمیگردونه که UI نترکه
    }

    const json = await res.json();
    
    // عملیات استخراج دیتا (Unwrapping)
    // اولویت ۱: دیتای مستقیم (آرایه یا آبجکت خالص)
    // اولویت ۲: دیتای داخل 'value'
    // اولویت ۳: دیتای داخل 'result'
    
    if (Array.isArray(defaultValue)) {
      // اگر انتظار آرایه داریم:
      if (Array.isArray(json)) return json as T;
      if (json && Array.isArray(json.value)) return json.value as T;
      if (json && Array.isArray(json.result)) return json.result as T;
      console.warn(`[Worpen Type Mismatch] Expected Array for ${endpoint}, got:`, json);
      return defaultValue;
    } else {
      // اگر انتظار آبجکت داریم (مثل وضعیت دیتابیس یا متریک‌ها):
      if (json.value) return json.value as T;
      if (json.result) return json.result as T;
      // اگر هیچکدوم نبود شاید خود آبجکت json دیتای اصلیه
      return json as T;
    }

  } catch (err) {
    console.error(`[Worpen Network Error] ${endpoint}:`, err);
    return defaultValue;
  }
}

// ----------------------------------------------------
// توابع اصلی (همه با مقدار پیش‌فرض امن صدا زده میشن)
// ----------------------------------------------------

export const fetchSystemPrereqs = async (): Promise<{ os: string; cpuCores: number; ramGB: number; storageGB: number; dockerVersion: string }> => {
  // این تابع نباید هیچوقت نال برگردونه
  const defaults: { os: string; cpuCores: number; ramGB: number; storageGB: number; dockerVersion: string } = { 
    os: "Linux (Fallback)", 
    cpuCores: 0, 
    ramGB: 0, 
    storageGB: 0, 
    dockerVersion: "0.0.0" 
  };
  
  // درخواست با مقدار پیش‌فرض امن
  const data = await requestWorpen<typeof defaults>('/api/system/prereqs', defaults);
  
  // لایه دوم محافظت: اگر os نداشت، دیفالت رو بده
  if (!data || !data.os) return defaults;
  return data;
};

export const fetchLogs = (): Promise<LogEntry[]> => 
  requestWorpen<LogEntry[]>('/api/monitoring/logs', []);

export const fetchApiRequests = (): Promise<ApiRequest[]> => 
  requestWorpen<ApiRequest[]>('/api/monitoring/requests', []);

export const fetchDatabaseStatus = (): Promise<DatabaseStatus> => 
  requestWorpen<DatabaseStatus>('/api/db/status', { 
    name: "Unknown", version: "0.0", status: "offline", connections: 0, maxConnections: 100, uptime: "0m" 
  } as DatabaseStatus);

export const fetchSecurityEvents = (): Promise<SecurityEvent[]> => 
  requestWorpen<SecurityEvent[]>('/api/security/events', []);

// Duplicate fetchSystemPrereqs removed: use the async, typed implementation above which includes fallbacks and validation.

export const fetchSystemMetrics = async () => {
  // این یکی نیاز به تبدیل تایپ داره چون گاهی رشته میاد
  try {
    const raw = await requestWorpen<any>('/api/system/metrics', {});
    return {
      cpuUsagePercent: Number(raw.cpuUsagePercent || 0),
      ramUsagePercent: Number(raw.ramUsagePercent || 0),
      diskUsagePercent: Number(raw.diskUsagePercent || 0),
      loadAvg: String(raw.loadAvg || "0.0")
    };
  } catch {
    return { cpuUsagePercent: 0, ramUsagePercent: 0, diskUsagePercent: 0, loadAvg: "0.0" };
  }
};

export const fetchServiceAccessPoints = () => 
  requestWorpen<Array<{ id: string; category: string; name: string; url: string; description: string }>>('/api/services/endpoints', []);

export const fetchCertificates = () => 
  requestWorpen<Array<{ id: string; name: string; issuedTo: string; expiresAt: string; valid: boolean }>>('/api/certificates', []);


// ----------------------------------------------------
// عملیات نوشتن (POST Requests - ماک شده)
// ----------------------------------------------------

const postMock = async (endpoint: string, body: any) => {
  // همیشه موفقیت آمیز برمیگردونه
  try {
      await fetch(`${API_BASE}/api/actions/generic-success`, { method: 'POST', body: JSON.stringify(body) });
  } catch {} // ایگنور ارور برای این بخش چون ماکه
  return { ok: true, message: "Action simulated via Worpen" };
};

export const fetchEnvFile = async () => ({ filename: '.env', content: 'MOCK=true' });
export const writeEnvFile = (c: string) => postMock('/api/actions/generic-success', { content: c });
export const restartSystem = (s: string) => postMock('/api/actions/generic-success', { scope: s });
export const uploadCertificate = (n: string, c: string) => postMock('/api/actions/generic-success', { name: n });
export const validateCertificate = async (id: string) => ({ ok: true, message: 'Validated', valid: true });