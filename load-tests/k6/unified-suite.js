import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    pixelstack_commerce: {
      executor: 'constant-vus',
      vus: 10,
      duration: '30s',
      exec: 'commerceFlow',
    },
    artemify_cms: {
      executor: 'constant-vus',
      vus: 10,
      duration: '30s',
      exec: 'artemifyFlow',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<250'],
  },
};

const SALEOR_URL = __ENV.SALEOR_URL || 'http://127.0.0.1:8000/graphql/';
const CMS_URL = __ENV.CMS_URL || 'http://127.0.0.1:1337/health';

export function commerceFlow() {
  const res = http.post(
    SALEOR_URL,
    JSON.stringify({ query: '{ __typename }' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, { 'saleor status 200': (r) => r.status === 200 });
  sleep(0.2);
}

export function artemifyFlow() {
  const res = http.get(CMS_URL);
  check(res, { 'cms status 200': (r) => r.status === 200 });
  sleep(0.2);
}
