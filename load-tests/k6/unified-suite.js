import http from 'k6/http';
import ws from 'k6/ws';
import { check, sleep } from 'k6';

// Required: SALEOR_URL (GraphQL endpoint) and CMS_URL (health/data endpoint).
// Optional: WS_URL — when set, a realtime handshake scenario is added.
const SALEOR_URL = __ENV.SALEOR_URL || 'https://api-rust.localhost/graphql/';
const CMS_URL = __ENV.CMS_URL || 'http://127.0.0.1:3100/health';
const WS_URL = __ENV.WS_URL || '';

// Public catalog query: exercises the materialized-view read path rather than
// just resolving the Query type.
const CATALOG_QUERY = `{
  products(first: 5) {
    totalCount
    edges { node { id name slug } }
  }
}`;

const scenarios = {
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
};

const thresholds = {
  'http_req_failed{scenario:pixelstack_commerce}': ['rate<0.01'],
  'http_req_duration{scenario:pixelstack_commerce}': ['p(95)<250'],
  'http_req_failed{scenario:artemify_cms}': ['rate<0.01'],
  'http_req_duration{scenario:artemify_cms}': ['p(95)<250'],
  checks: ['rate>0.99'],
};

if (WS_URL) {
  scenarios.artemify_ws = {
    executor: 'constant-vus',
    vus: 5,
    duration: '15s',
    exec: 'realtimeWsFlow',
    tags: { domain: 'realtime' },
  };
  thresholds['checks{scenario:artemify_ws}'] = ['rate>0.99'];
}

export const options = { scenarios, thresholds };

export function commerceFlow() {
  const res = http.post(
    SALEOR_URL,
    JSON.stringify({ query: CATALOG_QUERY }),
    { headers: { 'Content-Type': 'application/json' }, tags: { name: 'catalog' } }
  );
  check(res, {
    'saleor status 200': (r) => r.status === 200,
    'catalog query returns data': (r) => {
      try {
        const body = r.json();
        const products = body && body.data && body.data.products;
        return !body.errors && Boolean(products) && Array.isArray(products.edges);
      } catch (_) {
        return false;
      }
    },
  });
  sleep(0.2);
}

export function artemifyFlow() {
  const res = http.get(CMS_URL, { tags: { name: 'cms' } });
  check(res, {
    'cms status 200': (r) => r.status === 200,
    'cms body not an error page': (r) => r.status !== 200 || !/error/i.test(r.body || ''),
  });
  sleep(0.2);
}

export function realtimeWsFlow() {
  const res = ws.connect(WS_URL, {}, function (socket) {
    socket.on('open', () => socket.close());
    socket.on('error', () => {});
  });
  // 101 = upgraded; 401/403 = routed but authentication required.
  check(res, { 'ws handshake routed': (r) => r && [101, 401, 403].includes(r.status) });
  sleep(0.5);
}
