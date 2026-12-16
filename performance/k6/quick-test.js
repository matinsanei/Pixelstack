// ═══════════════════════════════════════════════════════════════════════════════
// K6 QUICK TEST - Initial Performance Validation
// Target: Quick smoke test before full 700K load test
// Duration: 5 minutes with gradual ramp-up to 10K users
// ═══════════════════════════════════════════════════════════════════════════════

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');

export const options = {
  stages: [
    { duration: '30s', target: 1000 },   // Ramp-up to 1K
    { duration: '1m', target: 5000 },    // Ramp-up to 5K
    { duration: '2m', target: 10000 },   // Ramp-up to 10K
    { duration: '1m', target: 10000 },   // Sustained 10K
    { duration: '30s', target: 0 },      // Ramp-down
  ],
  
  thresholds: {
    'errors': ['rate<0.05'],                    // Less than 5% errors
    'http_req_duration': ['p(95)<1000', 'p(99)<3000'], // 95% under 1s, 99% under 3s
    'api_response_time': ['p(95)<500'],         // API 95% under 500ms
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://pixelstack.cloud';
const API_URL = __ENV.API_URL || 'http://api.pixelstack.cloud';

function safeJson(r, selector) {
  if (r.status !== 200) return undefined;
  try {
    return r.json(selector);
  } catch (_) {
    return undefined;
  }
}

export default function() {
  // Test 1: Homepage
  group('Homepage', () => {
    const res = http.get(BASE_URL);
    check(res, {
      'homepage status 200': (r) => r.status === 200,
      'homepage loads fast': (r) => r.timings.duration < 2000,
    });
  });
  
  sleep(1);
  
  // Test 2: Products API
  group('Products API', () => {
    const payload = JSON.stringify({
      first: 20,
      after: null,
      sortBy: { field: 'CREATED_AT', direction: 'DESC' },
      filter: {}
    });
    
    const startTime = Date.now();
    const res = http.post(`${API_URL}/api/products`, payload, {
      headers: { 'Content-Type': 'application/json' },
    });
    const duration = Date.now() - startTime;
    
    apiResponseTime.add(duration);
    
    const result = check(res, {
      'API status 200': (r) => r.status === 200,
      'API has data': (r) => safeJson(r, 'data') !== undefined,
      'API response fast': (r) => r.timings.duration < 1000,
    });
    
    errorRate.add(!result);
  });
  
  sleep(2);
}

export function setup() {
  console.log('🧪 Running quick performance test (10K users)...');
  console.log(`📍 Base URL: ${BASE_URL}`);
  console.log(`📍 API URL: ${API_URL}`);
}

export function teardown() {
  console.log('✅ Quick test completed');
}
