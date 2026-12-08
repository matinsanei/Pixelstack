import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 200 },
    { duration: '30s', target: 500 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

export default function () {
  const resAuth = http.get('http://pixelstack.cloud/auth');
  
  check(resAuth, {
    'Auth page status is 200': (r) => r.status === 200,
    'Auth page loaded fast': (r) => r.timings.duration < 500,
  });

  sleep(1);
}