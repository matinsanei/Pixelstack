/**
 * Advanced Load Testing with k6
 * Tests API performance under various load scenarios
 * 
 * Installation: https://k6.io/docs/getting-started/installation/
 * Run: k6 run load-test-advanced.js
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const requests = new Counter('requests');

// Configuration
const BASE_URL = __ENV.API_URL || 'http://localhost:3000';

function safeJson(res, selector) {
  if (!res || res.status !== 200 || !res.body) return undefined;
  try {
    return res.json(selector);
  } catch (_) {
    return undefined;
  }
}

export const options = {
  stages: [
    // Ramp-up: 0 → 1000 users over 2 minutes
    { duration: '2m', target: 1000 },
    
    // Stay at 1000 users for 5 minutes
    { duration: '5m', target: 1000 },
    
    // Spike test: 1000 → 10000 users in 1 minute
    { duration: '1m', target: 10000 },
    
    // Stay at 10000 for 3 minutes (stress test)
    { duration: '3m', target: 10000 },
    
    // Scale down to 5000
    { duration: '2m', target: 5000 },
    
    // Stay at 5000 for 5 minutes (endurance test)
    { duration: '5m', target: 5000 },
    
    // Ramp down to 0
    { duration: '2m', target: 0 },
  ],
  
  thresholds: {
    // 95% of requests should be below 200ms
    'http_req_duration': ['p(95)<200'],
    
    // Error rate should be below 1%
    'errors': ['rate<0.01'],
    
    // 99% of requests should succeed
    'http_req_failed': ['rate<0.01'],
  },
  
  // Graceful ramp-down
  gracefulRampDown: '30s',
};

// Test scenarios
const scenarios = {
  homepage: {
    weight: 30,
    exec: 'testHomepage',
  },
  productList: {
    weight: 25,
    exec: 'testProductList',
  },
  productDetail: {
    weight: 20,
    exec: 'testProductDetail',
  },
  search: {
    weight: 15,
    exec: 'testSearch',
  },
  filters: {
    weight: 10,
    exec: 'testFilters',
  },
};

/**
 * Homepage test
 */
export function testHomepage() {
  group('Homepage', () => {
    const res = http.get(`${BASE_URL}/api/layout/homepage`, {
      headers: {
        'Accept': 'application/json',
      },
      tags: { name: 'homepage' },
    });
    
    const success = check(res, {
      'status is 200': (r) => r.status === 200,
      'response time < 200ms': (r) => r.timings.duration < 200,
      'has layout data': (r) => safeJson(r, 'data') !== undefined,
    });
    
    errorRate.add(!success);
    responseTime.add(res.timings.duration);
    requests.add(1);
  });
  
  sleep(1);
}

/**
 * Product list test
 */
export function testProductList() {
  group('Product List', () => {
    const params = {
      first: 20,
      sortBy: 'PRICE',
      sortDirection: 'ASC',
    };
    
    const url = `${BASE_URL}/api/products?${new URLSearchParams(params)}`;
    const res = http.get(url, {
      headers: {
        'Accept': 'application/json',
      },
      tags: { name: 'product_list' },
    });
    
    const success = check(res, {
      'status is 200': (r) => r.status === 200,
      'response time < 300ms': (r) => r.timings.duration < 300,
      'has products': (r) => {
        const data = safeJson(r, 'data.products');
        return Array.isArray(data) && data.length > 0;
      },
    });
    
    errorRate.add(!success);
    responseTime.add(res.timings.duration);
    requests.add(1);
  });
  
  sleep(1);
}

/**
 * Product detail test
 */
export function testProductDetail() {
  group('Product Detail', () => {
    // Simulate clicking on random products
    const productIds = [
      'UHJvZHVjdDoxOQ==',
      'UHJvZHVjdDoyMA==',
      'UHJvZHVjdDoyMQ==',
    ];
    
    const randomId = productIds[Math.floor(Math.random() * productIds.length)];
    const res = http.get(`${BASE_URL}/api/products/${randomId}`, {
      headers: {
        'Accept': 'application/json',
      },
      tags: { name: 'product_detail' },
    });
    
    const success = check(res, {
      'status is 200': (r) => r.status === 200,
      'response time < 250ms': (r) => r.timings.duration < 250,
      'has product data': (r) => safeJson(r, 'data') !== undefined,
    });
    
    errorRate.add(!success);
    responseTime.add(res.timings.duration);
    requests.add(1);
  });
  
  sleep(1);
}

/**
 * Search test
 */
export function testSearch() {
  group('Search', () => {
    const queries = ['پلاستیک', 'ظرف', 'لیوان', 'بشقاب', 'کاسه'];
    const randomQuery = queries[Math.floor(Math.random() * queries.length)];
    
    const res = http.get(`${BASE_URL}/api/search?query=${encodeURIComponent(randomQuery)}`, {
      headers: {
        'Accept': 'application/json',
      },
      tags: { name: 'search' },
    });
    
    const success = check(res, {
      'status is 200': (r) => r.status === 200,
      'response time < 150ms': (r) => r.timings.duration < 150,
      'has results': (r) => safeJson(r, 'data.products') !== undefined,
    });
    
    errorRate.add(!success);
    responseTime.add(res.timings.duration);
    requests.add(1);
  });
  
  sleep(1);
}

/**
 * Filters test
 */
export function testFilters() {
  group('Filters', () => {
    const res = http.get(`${BASE_URL}/api/filters/metadata`, {
      headers: {
        'Accept': 'application/json',
      },
      tags: { name: 'filters' },
    });
    
    const success = check(res, {
      'status is 200': (r) => r.status === 200,
      'response time < 200ms': (r) => r.timings.duration < 200,
      'has filters': (r) => safeJson(r, 'data') !== undefined,
    });
    
    errorRate.add(!success);
    responseTime.add(res.timings.duration);
    requests.add(1);
  });
  
  sleep(1);
}

/**
 * Setup function (runs once at the start)
 */
export function setup() {
  console.log('🚀 Starting load test...');
  console.log(`Target: ${BASE_URL}`);
  console.log('Stages: Ramp 0→1k→10k→5k→0');
  console.log('Duration: ~20 minutes');
}

/**
 * Teardown function (runs once at the end)
 */
export function teardown(data) {
  console.log('✅ Load test completed!');
  console.log('Check detailed results above.');
}

/**
 * Default scenario (runs for each VU)
 */
export default function() {
  // Randomly choose a scenario based on weights
  const rand = Math.random() * 100;
  
  if (rand < 30) {
    testHomepage();
  } else if (rand < 55) {
    testProductList();
  } else if (rand < 75) {
    testProductDetail();
  } else if (rand < 90) {
    testSearch();
  } else {
    testFilters();
  }
}

/**
 * Handle summary for custom output
 */
export function handleSummary(data) {
  return {
    'stdout': textSummary(data, { indent: ' ', enableColors: true }),
    'load-test-results.json': JSON.stringify(data, null, 2),
  };
}

// Helper function for text summary
function textSummary(data, options = {}) {
  const indent = options.indent || '';
  const enableColors = options.enableColors !== false;
  
  let summary = '\n';
  summary += '📊 Load Test Summary\n';
  summary += '='.repeat(50) + '\n\n';
  
  // Overall stats
  const metrics = data.metrics;
  
  if (metrics.http_reqs) {
    summary += `${indent}Total Requests: ${metrics.http_reqs.values.count}\n`;
    summary += `${indent}Requests/sec: ${metrics.http_reqs.values.rate.toFixed(2)}\n`;
  }
  
  if (metrics.http_req_duration) {
    summary += `${indent}Response Time (avg): ${metrics.http_req_duration.values.avg.toFixed(2)}ms\n`;
    summary += `${indent}Response Time (p95): ${metrics.http_req_duration.values['p(95)'].toFixed(2)}ms\n`;
    summary += `${indent}Response Time (p99): ${metrics.http_req_duration.values['p(99)'].toFixed(2)}ms\n`;
  }
  
  if (metrics.http_req_failed) {
    const failRate = (metrics.http_req_failed.values.rate * 100).toFixed(2);
    summary += `${indent}Failed Requests: ${failRate}%\n`;
  }
  
  summary += '\n' + '='.repeat(50) + '\n';
  
  return summary;
}
