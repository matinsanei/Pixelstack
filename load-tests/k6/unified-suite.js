import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    pixelstack_commerce: {
      executor: 'constant-vus',
      vus: 10,
      duration: '30s',
      exec: 'commerceFlow',
      tags: { domain: 'commerce' },
    },
    artemify_cms: {
      executor: 'constant-vus',
      vus: 10,
      duration: '30s',
      exec: 'artemifyFlow',
      tags: { domain: 'artemify' },
    },
    artemify_ws: {
      executor: 'constant-vus',
      vus: 5,
      duration: '15s',
      exec: 'realtimeWsFlow',
      tags: { domain: 'realtime' },
    },
  },
  thresholds: {
    'http_req_failed{scenario:pixelstack_commerce}': ['rate<0.01'],
    'http_req_duration{scenario:pixelstack_commerce}': ['p(95)<250'],
    'http_req_failed{scenario:artemify_cms}': ['rate<0.01'],
    'http_req_duration{scenario:artemify_cms}': ['p(95)<250'],
    checks: ['rate>0.99'],
  },
};

const SALEOR_URL = __ENV.SALEOR_URL || 'http://127.0.0.1:8000/graphql/';
const CMS_URL = __ENV.CMS_URL || 'http://127.0.0.1:3100/health';
const WS_URL = __ENV.WS_URL || 'ws://127.0.0.1:8080/ws';

export function commerceFlow() {
  const res = http.post(
    SALEOR_URL,
    JSON.stringify({ query: '{ products(first: 1) { edges { node { id } } } }' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(res, {
    'saleor status 200': (r) => r.status === 200,
    'saleor no graphql errors': (r) => {
      try {
        const body = r.json();
        return !body.errors && Boolean(body.data && body.data.products);
      } catch (_) {
        return false;
      }
    },
  });
  sleep(0.2);
}

export function artemifyFlow() {
  const res = http.get(CMS_URL);
  check(res, { 'artemis status 200': (r) => r.status === 200 });
  sleep(0.2);
}

export function realtimeWsFlow() {
  const res = ws.connect(WS_URL, {}, function (socket) {
    socket.on('open', () => {
      socket.close();
    });
  });
  check(res, { 'ws handshake 101': (r) => r && r.status === 101 });
  sleep(0.5);
}
