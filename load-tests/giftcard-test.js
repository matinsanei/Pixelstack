import http from 'k6/http';
import { sleep, check } from 'k6';

export const options = {
  insecureSkipTLSVerify: true,
  maxDuration: '6m',
  stages: [
    { duration: '30s', target: 500 },
    { duration: '1m', target: 2000 },
    { duration: '1m30s', target: 5000 },
    { duration: '1m', target: 10000 },
    { duration: '1m', target: 10000 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'],
    http_req_failed: ['rate<0.05'],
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