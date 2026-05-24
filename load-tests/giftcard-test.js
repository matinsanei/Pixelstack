import http from 'k6/http';
import { sleep, check } from 'k6';

export const options = {
  insecureSkipTLSVerify: true,
  maxDuration: '6m', // اطمینان از پایان تست در ۶ دقیقه
  stages: [
    // گرم‌شدن: ۰ → ۵۰۰ کاربر در ۳۰ ثانیه
    { duration: '30s', target: 500 },
    // افزایش تند: ۵۰۰ → ۲۰۰۰ کاربر در ۱ دقیقه
    { duration: '1m', target: 2000 },
    // ادامه افزایش: ۲۰۰۰ → ۵۰۰۰ کاربر در ۱.۵ دقیقه
    { duration: '1m30s', target: 5000 },
    // جهش نهایی: ۵۰۰۰ → ۱۰,۰۰۰ کاربر در ۱ دقیقه
    { duration: '1m', target: 10000 },
    // حفظ بار در ۱۰,۰۰۰ کاربر به مدت ۱ دقیقه
    { duration: '1m', target: 10000 },
    // کاهش سریع: ۱۰,۰۰۰ → ۰ در ۳۰ ثانیه
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'],  // ۹۵٪ درخواست‌ها زیر ۵ ثانیه (با توجه به بار سنگین)
    http_req_failed: ['rate<0.05'],     // نرخ خطای زیر ۵٪ (ممکن است rate-limiting فعال شود)
  },
};

export default function () {
  const res = http.get('https://pixelstack.cloud/product/gift-card-500');
  check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 5s': (r) => r.timings.duration < 5000,
  });
  sleep(1);
}