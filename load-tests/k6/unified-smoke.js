import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    pixelstack_api: {
      executor: 'constant-vus',
      vus: Number(__ENV.K6_VUS || 5),
      duration: __ENV.K6_DURATION || '30s',
      exec: 'pixelstackSmoke',
    },
    artemify_cms: {
      executor: 'constant-vus',
      vus: Number(__ENV.K6_VUS || 5),
      duration: __ENV.K6_DURATION || '30s',
      exec: 'artemifySmoke',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500'],
  },
};

const API_URL = __ENV.API_URL || 'http://localhost:3100';
const CMS_URL = __ENV.CMS_URL || 'http://localhost:1337';

export function pixelstackSmoke() {
  const res = http.get(`${API_URL}/health`);
  check(res, { 'api /health 200': (r) => r.status === 200 });
  sleep(1);
}

export function artemifySmoke() {
  const res = http.get(`${CMS_URL}/_health`);
  check(res, { 'cms /_health 200': (r) => r.status === 200 });
  sleep(1);
}
