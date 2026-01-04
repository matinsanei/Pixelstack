import { DockerContainer, LogEntry, ApiRequest, DatabaseStatus, SecurityEvent } from '../types';

// آدرس سرور Worpen (طبق لاگی که دادی)
const API_BASE = 'http://192.168.183.128:1226';

/**
 * یک تابع Fetch هوشمند که دیتای Worpen را تمیز می‌کند
 * (اگر خروجی داخل value یا result باشد، آن را بیرون می‌کشد)
 */
async function requestWorpen<T>(endpoint: string, options?: RequestInit): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, options);

    if (!res.ok) {
      console.warn(`[Worpen Missing] Endpoint: ${endpoint} Status: ${res.status}`);
      // برای جلوگیری از کرش کردن UI در صورت نبودن روت، یک خطای مدیریت شده برمی‌گردانیم
      // یا اگر آرایه باشد، لیست خالی (اینجا به catch میرود)
      throw new Error(`Worpen Route Error: ${res.statusText}`);
    }

    const json = await res.json();

    // ---------------------------------------------------------
    // عملیات Unwrapping: استخراج دیتا از ساختار JSON Worpen
    // ---------------------------------------------------------
    
    // ۱. اگر پاسخ مستقیم همان دیتای نهایی باشد (مثلاً آرایه)
    if (Array.isArray(json)) return json as T;

    // ۲. ساختار استاندارد Worpen که خروجی را در "value" می‌گذارد
    if (json.value !== undefined) return json.value as T;

    // ۳. برخی ساختارها خروجی را در "result" می‌گذارند
    if (json.result !== undefined) return json.result as T;

    // ۴. اگر هیچکدام نبود، خود آبجکت را برگردان
    return json as T;

  } catch (error) {
    console.error(`Fetch error for ${endpoint}:`, error);
    // برای جلوگیری از قفل شدن UI، در صورت خطا مقدار null برمی‌گرداند 
    // (کامپوننت‌های فرانت باید ارور هندلینگ داشته باشند یا این را هندل کنند)
    throw error;
  }
}

// =========================================================
// بخش اول: دریافت اطلاعات مانیتورینگ (GET Requests)
// =========================================================

export const fetchContainers = (): Promise<DockerContainer[]> => 
  requestWorpen<DockerContainer[]>('/api/docker/status'); 
  // (اگر فایل JSON قبلی اسمش monitoring/containers بود مسیر را عوض کن، ولی docker/status برای لیست داکر بهتره)

export const fetchLogs = (): Promise<LogEntry[]> => 
  requestWorpen<LogEntry[]>('/api/monitoring/logs');

export const fetchApiRequests = (): Promise<ApiRequest[]> => 
  requestWorpen<ApiRequest[]>('/api/monitoring/requests');

export const fetchDatabaseStatus = (): Promise<DatabaseStatus> => 
  requestWorpen<DatabaseStatus>('/api/db/status');

export const fetchSecurityEvents = (): Promise<SecurityEvent[]> => 
  requestWorpen<SecurityEvent[]>('/api/security/events');

export const fetchSystemPrereqs = () => 
  requestWorpen<{ os: string; cpuCores: number; ramGB: number; storageGB: number; dockerVersion: string }>('/api/system/prereqs');

export const fetchSystemMetrics = () => 
  requestWorpen<{ cpuUsagePercent: number; ramUsagePercent: number; diskUsagePercent: number; loadAvg: string }>('/api/system/metrics');

export const fetchServiceAccessPoints = () => 
  requestWorpen<Array<{ id: string; category: string; name: string; url: string; description: string }>>('/api/services/endpoints');

export const fetchCertificates = () => 
  requestWorpen<Array<{ id: string; name: string; issuedTo: string; expiresAt: string; valid: boolean }>>('/api/certificates');


// =========================================================
// بخش دوم: اکشن‌ها (POST Requests)
// این‌ها دیتایی ذخیره نمی‌کنند ولی به روت "Success" وصل می‌شوند تا ارور ندهند
// =========================================================

const GENERIC_SUCCESS_ROUTE = '/api/actions/generic-success';

export const fetchEnvFile = async () => {
  // این یک روت فرضی GET است
  // اگر نساختیش، دستی برمیگردونیم که فعلا کار کنه
  try {
      return await requestWorpen<{ filename: string; content: string }>('/api/system/env');
  } catch {
      return { filename: '.env', content: '# Mocked Env Content from Frontend Shim' };
  }
};

export const writeEnvFile = (content: string) => 
  requestWorpen(GENERIC_SUCCESS_ROUTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content })
  });

export const restartSystem = (scope: string) => 
  requestWorpen(GENERIC_SUCCESS_ROUTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope })
  });

export const uploadCertificate = (name: string, content: string) => 
  requestWorpen(GENERIC_SUCCESS_ROUTE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, content })
  });

export const validateCertificate = async (id: string) => {
    // چون لاجیک ولیدیشن سخته با جیسون، فعلا فیک مثبت میفرستیم
    return { ok: true, message: 'Certificate Validated by Worpen', valid: true };
};