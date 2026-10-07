import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Lightweight frontend page-load test against the default storefront.
// One VU = one full Next.js SSR/ISR page load; 7 public pages per iteration.

const BASE = 'https://www.artemify.cloud';

const PAGES = [
  '/fa/',
  '/fa/about',
  '/fa/products',
  '/fa/categories',
  '/fa/faq',
  '/fa/blog',
  '/fa/auth',
];

const pageErrorRate = new Rate('page_errors');
const pageDuration = new Trend('page_duration');

export const options = {
  stages: [
    { duration: '1m', target: 10 },  // warm-up
    { duration: '2m', target: 50 },  // ramp up to 50 VUs
    { duration: '4m', target: 50 },  // hold 50 VUs
    { duration: '2m', target: 25 },  // ramp down
    { duration: '1m', target: 0 },   // cool-down
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],        // < 5% failures
    http_req_duration: ['p(95)<3000'],     // p95 < 3s (light expectations)
    page_errors: ['rate<0.05'],
  },
};

export default function () {
  for (const page of PAGES) {
    const res = http.get(BASE + page, { tags: { name: page } });
    const ok = res.status === 200;
    check(res, { [`${page} returns 200`]: () => ok });
    pageErrorRate.add(!ok);
    pageDuration.add(res.timings.duration);
    sleep(1);
  }
}