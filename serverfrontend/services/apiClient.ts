// تنظیم آدرس سرور Worpen (اگر پورت دیگری ست کردی اینجا عوض کن)
const API_BASE = 'http://192.168.183.128:1226';
// یک تابع کمکی ساده برای گرفتن دیتا (GET)
const get = async (endpoint: string) => {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`);
    if (!response.ok) {
      console.warn(`Worpen route missing for: ${endpoint}`);
      return []; // یا مقدار پیش‌فرض در صورت نبودن روت
    }
    const json = await response.json();
    
    // در Worpen معمولاً خروجی در کلید result قرار داره، اگر مستقیم بود که هیچی
    // بسته به کانفیگ Worpen ممکنه خروجی مستقیم باشه یا توی { result: ... }
    // فعلاً فرض می‌کنیم مستقیم دیتای ولیو رو میگیریم
    return json; 
  } catch (err) {
    console.error(`Error fetching ${endpoint}:`, err);
    throw err;
  }
};

// یک تابع کمکی برای ارسال دیتا (POST/PUT) - فعلاً ماک می‌کنیم
const post = async (endpoint: string, data: any = {}) => {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return response.json();
  } catch (err) {
    // اگر روت POST رو هنوز نساختی، یه جواب فیک موفقیت‌آمیز برمی‌گردونه که فرانت کرش نکنه
    console.warn(`Action simulated locally for ${endpoint}`);
    return { ok: true, message: "Simulated Success via Client" };
  }
};

// ----------------------------------------------------
// نگاشت (Mapping) توابع به روت‌هایی که در Worpen ساختیم
// ----------------------------------------------------

export interface DockerContainer {
  id?: string;
  name?: string;
  image?: string;
  status?: string;
  [key: string]: any;
}

export const fetchContainers = async (): Promise<DockerContainer[]> => {
  try {
    // 1. درخواست به سرور
    const rawData = await requestWorpen<any>('/api/docker/status');
    
    // 2. لاگ کردن چیزی که واقعا اومده (برای دیباگ من و تو توی کنسول مرورگر)
    console.log("🛠 DEBUG WRON DATA:", rawData);

    // 3. بررسی دقیق ساختار (Extraction Logic)
    let finalData: any = [];

    if (Array.isArray(rawData)) {
      finalData = rawData;
    } 
    else if (rawData && Array.isArray(rawData.value)) {
      finalData = rawData.value;
    }
    else if (rawData && Array.isArray(rawData.result)) {
      finalData = rawData.result;
    } 
    else {
      // اگر دیتا چرت و پرت بود، فقط هشدار بده و لیست خالی رد کن (نذار برنامه کرش کنه)
      console.warn("⚠️ Data structure mismatch! Expected array, got:", rawData);
      return []; 
    }

    return finalData;

  } catch (error) {
    console.error("❌ Error in fetchContainers:", error);
    return []; // در صورت قطعی اینترنت هم آرایه خالی بده که صفحه سفید نشه
  }
};
// 2. Logs (روت ساختیم)
export const fetchLogs = () => get('/api/monitoring/logs');

// 3. Database Status (روت ساختیم)
export const fetchDatabaseStatus = () => get('/api/db/status');

// 4. Security Events (روت ساختیم - فیکس شد)
export const fetchSecurityEvents = () => get('/api/security/events');

// 5. System Metrics (روت ساختیم)
export const fetchSystemMetrics = () => get('/api/system/metrics');

// 6. Services Endpoints (روت ساختیم)
export const fetchServiceAccessPoints = () => get('/api/services/endpoints');

// 7. Certificates (روت ساختیم)
export const fetchCertificates = () => get('/api/certificates');


// ----------------------------------------------------
// روت‌های باقی‌مانده (هنوز فایل JSON این‌ها رو نساختیم)
// برای اینکه برنامه خطا نده، اینا رو به آدرس‌های فرضی وصل کردم
// ----------------------------------------------------

export const fetchApiRequests = () => get('/api/monitoring/requests'); // نیاز به ساخت روت JSON
export const fetchSystemPrereqs = () => get('/api/system/prereqs');    // نیاز به ساخت روت JSON

export const fetchEnvFile = () => get('/api/system/env');
export const writeEnvFile = (content: string) => post('/api/system/env', { content });
export const restartSystem = (scope: string) => post('/api/system/restart', { scope });

export const uploadCertificate = (name: string, content: string) => post('/api/certificates/upload', { name, content });
export const validateCertificate = (id: string) => post('/api/certificates/validate', { id });


// اکسپورت پیش‌فرض برای سازگاری با ایمپورت‌های قدیمی
export default {
  fetchContainers,
  fetchLogs,
  fetchApiRequests,
  fetchDatabaseStatus,
  fetchSecurityEvents,
  fetchEnvFile,
  writeEnvFile,
  restartSystem,
  fetchCertificates,
  uploadCertificate,
  validateCertificate,
  fetchSystemPrereqs,
  fetchSystemMetrics,
  fetchServiceAccessPoints,
};async function requestWorpen<T>(endpoint: string): Promise<T> {  try {    const raw = await get(endpoint);    console.debug(`[Worpen] raw response for ${endpoint}:`, raw);

    // If the API returns array directly
    if (Array.isArray(raw)) return raw as unknown as T;

    // If null/undefined just return as-is (caller will handle)
    if (raw === null || raw === undefined) return raw as unknown as T;

    // If it's an object, try common wrapper keys used by Worpen
    if (typeof raw === 'object') {
      const keys = ['result', 'value', 'data', 'payload', 'items', 'rows', 'results'];
      for (const key of keys) {
        if (key in raw && (raw as any)[key] !== undefined) {
          return (raw as any)[key] as T;
        }
      }

      // Handle an error-shaped response like { ok: false, message: '...' }
      if ('ok' in raw && (raw as any).ok === false) {
        throw new Error((raw as any).message || `Worpen responded with ok=false for ${endpoint}`);
      }

      // Otherwise assume the object itself is the payload
      return raw as T;
    }

    // Primitive (string/number/boolean) or anything else
    return raw as unknown as T;
  } catch (err) {
    console.error(`requestWorpen error for ${endpoint}:`, err);
    throw err;
  }
}