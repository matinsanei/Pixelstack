import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Spike stress test against the default storefront — sudden pressure (no warm-up ramp),
// 3-minute hold. Target VUs configurable via TARGET_VUS env (default 1000).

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

const TARGET_VUS = Number(__ENV.TARGET_VUS || 1000);

const pageErrorRate = new Rate('page_errors');
const pageDuration = new Trend('page_duration');

export const options = {
  stages: [
    { duration: '10s', target: TARGET_VUS },  // sudden spike
    { duration: '3m', target: TARGET_VUS },   // hold
    { duration: '30s', target: 0 },           // drop
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<3000'],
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