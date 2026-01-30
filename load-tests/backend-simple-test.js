import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Metrics
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const successCounter = new Counter('success_count');
const failCounter = new Counter('fail_count');

export const options = {
  stages: [
    { duration: '1m', target: 50 },
    { duration: '2m', target: 100 },
    { duration: '1m', target: 200 },
    { duration: '2m', target: 200 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    'http_req_duration': ['p(95)<500', 'p(99)<1000'],
    'http_req_failed': ['rate<0.01'],
    'errors': ['rate<0.01'],
  },
};

const BASE_URL = 'http://ignitestack_custom_api:3000';

export default function () {
  // Health check
  let res = http.get(`${BASE_URL}/api/health`);
  let success = check(res, {
    'health 200': (r) => r.status === 200,
  });
  
  if (success) successCounter.add(1);
  else failCounter.add(1);
  errorRate.add(!success ? 1 : 0);
  responseTime.add(res.timings.duration);
  
  sleep(1);
  
  // Layout - homepage
  res = http.get(`${BASE_URL}/api/layout/homepage`);
  success = check(res, {
    'layout 200': (r) => r.status === 200,
  });
  
  if (success) successCounter.add(1);
  else failCounter.add(1);
  errorRate.add(!success ? 1 : 0);
  responseTime.add(res.timings.duration);
  
  sleep(1);
  
  // DB health
  res = http.get(`${BASE_URL}/api/db/health`);
  success = check(res, {
    'db health 200': (r) => r.status === 200,
  });
  
  if (success) successCounter.add(1);
  else failCounter.add(1);
  errorRate.add(!success ? 1 : 0);
  responseTime.add(res.timings.duration);
  
  sleep(2);
}

export function setup() {
  console.log('🚀 Backend Load Test Starting...');
  console.log(`📍 Target: ${BASE_URL}`);
  console.log(`⏱️  Duration: 7 minutes`);
  console.log(`👥 Max: 200 concurrent users`);
  console.log('');
  
  const res = http.get(`${BASE_URL}/api/health`);
  if (res.status !== 200) {
    throw new Error('API not available!');
  }
  
  console.log('✅ API is ready!\n');
}

export function teardown() {
  console.log('\n🏁 Load Test Completed!');
}
