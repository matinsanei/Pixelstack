import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Metrics
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

// Quick Load Test - 5 دقیقه
export const options = {
  stages: [
    { duration: '30s', target: 100 },   // Ramp up to 100 users
    { duration: '2m', target: 100 },    // Stay at 100 users
    { duration: '1m', target: 500 },    // Spike to 500 users
    { duration: '1m', target: 500 },    // Stay at 500
    { duration: '30s', target: 0 },     // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500'],
    'http_req_failed': ['rate<0.05'],
    'errors': ['rate<0.05'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://ignitestack_custom_api:3000';

const endpoints = [
  { url: '/api/health', weight: 10 },
  { url: '/api/layout/homepage', weight: 30 },
  { url: '/api/filters', weight: 20 },
  { url: '/api/search?q=test', weight: 20 },
  { url: '/api/db/health', weight: 10 },
  { url: '/api/db/pool-stats', weight: 10 },
];

function selectEndpoint() {
  const total = endpoints.reduce((sum, e) => sum + e.weight, 0);
  let rand = Math.random() * total;
  
  for (const endpoint of endpoints) {
    rand -= endpoint.weight;
    if (rand <= 0) return endpoint.url;
  }
  return endpoints[0].url;
}

export default function () {
  const url = `${BASE_URL}${selectEndpoint()}`;
  const res = http.get(url);
  
  const success = check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 1s': (r) => r.timings.duration < 1000,
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  
  sleep(1);
}

export function setup() {
  console.log('🚀 Quick Load Test Starting...');
  console.log(`Target: ${BASE_URL}`);
  const res = http.get(`${BASE_URL}/api/health`);
  if (res.status !== 200) {
    throw new Error('API not available!');
  }
  console.log('✅ API Available\n');
}

export function teardown() {
  console.log('\n✅ Quick Load Test Completed!');
}
