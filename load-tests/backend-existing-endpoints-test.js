import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Metrics
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');
const requestCounter = new Counter('http_reqs_by_endpoint');

// Load Test - فقط endpointهای موجود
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
    'http_req_failed': ['rate<0.01'],   // Less than 1% errors
    'errors': ['rate<0.01'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://ignitestack_custom_api:3000';

// فقط endpointهایی که الان وجود دارن
const endpoints = [
  { url: '/api/health', weight: 20 },
  { url: '/health', weight: 10 },
  { url: '/api/layout/homepage', weight: 50 },  // اصلی‌ترین endpoint
  { url: '/api/db/health', weight: 10 },
  { url: '/api/db/pool-stats', weight: 10 },
];

function selectEndpoint() {
  const total = endpoints.reduce((sum, e) => sum + e.weight, 0);
  let rand = Math.random() * total;
  
  for (const endpoint of endpoints) {
    rand -= endpoint.weight;
    if (rand <= 0) return endpoint;
  }
  return endpoints[0];
}

export default function () {
  const endpoint = selectEndpoint();
  const url = `${BASE_URL}${endpoint.url}`;
  const res = http.get(url);
  
  const success = check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 1s': (r) => r.timings.duration < 1000,
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  requestCounter.add(1, { endpoint: endpoint.url });
  
  sleep(1);
}

export function setup() {
  console.log('🚀 Load Test - Existing Endpoints Only');
  console.log(`Target: ${BASE_URL}`);
  
  // Test all endpoints
  const testEndpoints = [
    '/api/health',
    '/health', 
    '/api/layout/homepage',
    '/api/db/health',
    '/api/db/pool-stats'
  ];
  
  console.log('\n📋 Testing endpoints availability:');
  let allOk = true;
  for (const endpoint of testEndpoints) {
    const res = http.get(`${BASE_URL}${endpoint}`);
    const status = res.status === 200 ? '✅' : '❌';
    console.log(`${status} ${endpoint} - ${res.status}`);
    if (res.status !== 200) allOk = false;
  }
  
  if (!allOk) {
    throw new Error('Some endpoints not available!');
  }
  
  console.log('\n✅ All endpoints ready\n');
}

export function teardown(data) {
  console.log('\n✅ Load Test Completed!');
}
