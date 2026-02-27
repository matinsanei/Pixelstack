import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE = 'http://api.pixelstack.cloud';
const FRONTEND = 'http://pixelstack.cloud';

const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

export const options = {
  stages: [
    { duration: '30s', target: 10 },   // Ramp up to 10 VUs
    { duration: '1m', target: 50 },    // Ramp up to 50 VUs
    { duration: '2m', target: 100 },   // Hold 100 VUs
    { duration: '30s', target: 200 },  // Spike to 200 VUs
    { duration: '1m', target: 100 },   // Back to 100 VUs
    { duration: '30s', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    errors: ['rate<0.05'],  // Less than 5% error rate
  },
};

export default function () {
  // Test homepage
  let homeRes = http.get(FRONTEND + '/');
  check(homeRes, { 'homepage 200': (r) => r.status === 200 });
  errorRate.add(homeRes.status !== 200);

  sleep(0.5);

  // Test API health
  let healthRes = http.get(BASE + '/health');
  check(healthRes, { 'health 200': (r) => r.status === 200 });
  apiResponseTime.add(healthRes.timings.duration);

  sleep(0.5);

  // Test layout endpoint (cached)
  let layoutRes = http.get(BASE + '/layout/homepage');
  check(layoutRes, { 'layout 200': (r) => r.status === 200 });

  sleep(0.5);

  // Test products list
  let productsRes = http.post(
    BASE + '/products',
    JSON.stringify({ page: 1, limit: 20 }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(productsRes, { 'products 200': (r) => r.status === 200 });

  sleep(1);
}
