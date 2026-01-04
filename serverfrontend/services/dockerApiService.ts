export interface PsContainer {
  ID: string;
  Image: string;
  Command?: string;
  RunningFor?: string; // گاهی فیلدها متفاوتن، منطبق با اینترفیس خودت
  Ports?: string;
  Status?: string;
  State?: string; // اضافه شد چون در داکر معموله
  Names: string;
  Networks?: string;
}

// تنظیم آدرس Worpen (آی‌پی سرور خودت رو جایگزین کن)
// نکته: اگر این فایل جداست و دسترسی به متغیر فایل قبلی نداری، اینجا دوباره ست کن
const API_BASE = 'http://192.168.183.128:1226'; 

export async function fetchContainers(): Promise<PsContainer[]> {
  try {
    const res = await fetch(`${API_BASE}/api/docker/status`);
    if (!res.ok) throw new Error('Failed to fetch containers from Worpen');
    const containers = await res.json();
    console.log('Fetched containers from mock:', containers);
    
    // گاهی Worpen خروجی رو تو یک آبجکت می‌ذاره، گاهی مستقیم آرایه
    // این خط برای اطمینان هست (اگر مستقیم آرایه میاد، خط پایین لازم نیست)
    // return containers.value || containers.result || containers;
    return containers; 
  } catch (err) {
    console.error("Docker fetch error:", err);
    return [];
  }
}

export function getLogsStreamUrl(containerName: string): string {
  // این تابع حالا به Worpen اشاره می‌کنه
  // چون Worpen روت داینامیک داره (:name)، این آدرس درسته
  return `${API_BASE}/api/docker/logs/${encodeURIComponent(containerName)}/stream`;
}