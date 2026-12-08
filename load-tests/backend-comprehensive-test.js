import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// =============================================
// Custom Metrics
// =============================================
const errorRate = new Rate('errors');
const apiResponseTime = new Trend('api_response_time');
const successfulRequests = new Counter('successful_requests');
const failedRequests = new Counter('failed_requests');

// =============================================
// Test Configuration
// =============================================
export const options = {
  scenarios: {
    warmup: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 50 },
        { duration: '1m', target: 50 },
      ],
      gracefulRampDown: '10s',
      startTime: '0s',
    },

    normalLoad: {
      executor: 'ramping-vus',
      startVUs: 50,
      stages: [
        { duration: '2m', target: 200 },   // 50 → 200 users
        { duration: '3m', target: 200 },
        { duration: '1m', target: 100 },
      ],
      gracefulRampDown: '30s',
      startTime: '1m30s',
    },

    spike: {
      executor: 'ramping-vus',
      startVUs: 100,
      stages: [
        { duration: '10s', target: 500 },
        { duration: '1m', target: 500 },
        { duration: '10s', target: 100 },
      ],
      gracefulRampDown: '10s',
      startTime: '6m30s',
    },

    stress: {
      executor: 'ramping-vus',
      startVUs: 100,
      stages: [
        { duration: '1m', target: 500 },   // 500 users
        { duration: '2m', target: 1000 },  // 1000 users
        { duration: '1m', target: 1500 },
        { duration: '2m', target: 1500 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
      startTime: '8m30s',
    },
  },

  thresholds: {
    'http_req_duration': ['p(95)<500', 'p(99)<1000'],  // 95% < 500ms, 99% < 1s
    'http_req_failed': ['rate<0.05'],
    'errors': ['rate<0.05'],
    'api_response_time': ['p(95)<500'],
  },
};

// =============================================
// Base URL
// =============================================
const BASE_URL = __ENV.API_URL || 'http://pixelstack_custom_api:3000';

// =============================================
// =============================================

const endpointWeights = {
  health: 5,
  layout: 20,
  products: 25,
  search: 15,
  filters: 10,
  recommendations: 10,
  cart: 10,
  analytics: 5,
};

function selectRandomEndpoint() {
  const rand = Math.random() * 100;
  let cumulative = 0;
  
  for (const [endpoint, weight] of Object.entries(endpointWeights)) {
    cumulative += weight;
    if (rand <= cumulative) {
      return endpoint;
    }
  }
  return 'health';
}

// =============================================
// API Calls
// =============================================

function testHealthCheck() {
  const res = http.get(`${BASE_URL}/api/health`);
  
  check(res, {
    'health check status 200': (r) => r.status === 200,
    'health check has status': (r) => r.json('status') !== undefined,
  }) || errorRate.add(1);
  
  apiResponseTime.add(res.timings.duration);
  return res.status === 200;
}

function testLayoutHomepage() {
  const res = http.get(`${BASE_URL}/api/layout/homepage`, {
    headers: { 'Accept': 'application/json' },
  });
  
  const success = check(res, {
    'layout status 200': (r) => r.status === 200,
    'layout has data': (r) => {
      try {
        const body = r.json();
        return body && (body.success || body.data || body.sections);
      } catch {
        return false;
      }
    },
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  return success;
}

function testProductsList() {
  const payload = JSON.stringify({
    first: 20,
    after: null,
    sortBy: { field: 'CREATED_AT', direction: 'DESC' },
  });
  
  const res = http.post(`${BASE_URL}/api/products`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });
  
  const success = check(res, {
    'products status 200': (r) => r.status === 200,
    'products has data': (r) => {
      try {
        const body = r.json();
        return body && body.data;
      } catch {
        return false;
      }
    },
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  return success;
}

function testSearch() {
  const searchTerms = ['پلاستیک', 'سطل', 'بشقاب', 'لیوان', 'product'];
  const term = searchTerms[Math.floor(Math.random() * searchTerms.length)];
  
  const res = http.get(`${BASE_URL}/api/search?q=${encodeURIComponent(term)}`, {
    headers: { 'Accept': 'application/json' },
  });
  
  const success = check(res, {
    'search status 200': (r) => r.status === 200,
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  return success;
}

function testFilters() {
  const res = http.get(`${BASE_URL}/api/filters`, {
    headers: { 'Accept': 'application/json' },
  });
  
  const success = check(res, {
    'filters status 200': (r) => r.status === 200,
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  return success;
}

function testDatabaseHealth() {
  const res = http.get(`${BASE_URL}/api/db/health`, {
    headers: { 'Accept': 'application/json' },
  });
  
  const success = check(res, {
    'db health status 200 or 503': (r) => r.status === 200 || r.status === 503,
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  return success;
}

function testPoolStats() {
  const res = http.get(`${BASE_URL}/api/db/pool-stats`, {
    headers: { 'Accept': 'application/json' },
  });
  
  const success = check(res, {
    'pool stats status 200': (r) => r.status === 200,
  });
  
  errorRate.add(!success ? 1 : 0);
  apiResponseTime.add(res.timings.duration);
  return success;
}

// =============================================
// Main Test Function
// =============================================
export default function () {
  const endpoint = selectRandomEndpoint();
  
  let success = false;
  
  switch (endpoint) {
    case 'health':
      success = testHealthCheck();
      break;
    case 'layout':
      success = testLayoutHomepage();
      break;
    case 'products':
      success = testProductsList();
      break;
    case 'search':
      success = testSearch();
      break;
    case 'filters':
      success = testFilters();
      break;
    case 'db_health':
      success = testDatabaseHealth();
      break;
    case 'pool_stats':
      success = testPoolStats();
      break;
    default:
      success = testHealthCheck();
  }
  
  // Update counters
  if (success) {
    successfulRequests.add(1);
  } else {
    failedRequests.add(1);
  }
  
  sleep(Math.random() * 2 + 0.5);
}

// =============================================
// Setup & Teardown
// =============================================
export function setup() {
  console.log('🚀 Starting Load Test...');
  console.log(`📍 Target: ${BASE_URL}`);
  console.log(`⏱️  Duration: ~15 minutes`);
  console.log(`👥 Max VUs: 1500`);
  console.log('');
  
  // Test connection
  const res = http.get(`${BASE_URL}/api/health`);
  if (res.status !== 200) {
    throw new Error(`API is not available! Status: ${res.status}`);
  }
  
  console.log('✅ API is available, starting test...');
  console.log('');
  
  return { startTime: new Date().toISOString() };
}

export function teardown(data) {
  console.log('');
  console.log('🏁 Load Test Completed!');
  console.log(`Started at: ${data.startTime}`);
  console.log(`Ended at: ${new Date().toISOString()}`);
}
