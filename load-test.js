import http from 'k6/http';
import { check, sleep } from 'k6';

// ⚙️ تنظیمات سناریو (فشار رو کم کم زیاد می‌کنیم)
export const options = {
  stages: [
    { duration: '30s', target: 50 },  // گرم کردن موتور (۵۰ کاربر)
    { duration: '1m', target: 200 },  // فشار متوسط (۲۰۰ کاربر همزمان)
    { duration: '30s', target: 500 }, // فشار بالا (۵۰۰ کاربر همزمان) - پیک ترافیک
    { duration: '30s', target: 0 },   // سرد کردن
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],   // ارورها باید زیر ۱٪ باشن
    http_req_duration: ['p(95)<500'], // ۹۵٪ درخواست‌ها باید زیر ۵۰۰ میلی‌ثانیه جواب بدن
  },
};

export default function () {
  // تست صفحه Auth (فقط Frontend - Next.js SSR)
  const resAuth = http.get('http://ignitestack.cloud/auth');
  
  check(resAuth, {
    'Auth page status is 200': (r) => r.status === 200,
    'Auth page loaded fast': (r) => r.timings.duration < 500,
  });

  sleep(1);
}