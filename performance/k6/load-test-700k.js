// ═══════════════════════════════════════════════════════════════════════════════
// K6 LOAD TEST - 700,000 CONCURRENT USERS
// Target: Test infrastructure under extreme load
// Duration: 30 minutes ramp-up + 1 hour sustained load + 10 minutes ramp-down
// ═══════════════════════════════════════════════════════════════════════════════

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// ═══════════════════════════════════════════════════════════════════════════════
// CUSTOM METRICS
// ═══════════════════════════════════════════════════════════════════════════════

const errorRate = new Rate('errors');
const productPageDuration = new Trend('product_page_duration');
const apiResponseTime = new Trend('api_response_time');
const cacheHitRate = new Rate('cache_hits');
const requestCounter = new Counter('total_requests');

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION - 700K CONCURRENT USERS
// ═══════════════════════════════════════════════════════════════════════════════

export const options = {
  stages: [
    // Warm-up phase - 50K users
    { duration: '5m', target: 50000 },
    
    // Ramp-up phase 1 - 100K users
    { duration: '5m', target: 100000 },
    
    // Ramp-up phase 2 - 250K users
    { duration: '5m', target: 250000 },
    
    // Ramp-up phase 3 - 500K users
    { duration: '10m', target: 500000 },
    
    // Final ramp-up - 700K users
    { duration: '10m', target: 700000 },
    
    // Sustained load - 700K users for 1 hour
    { duration: '60m', target: 700000 },
    
    // Ramp-down phase
    { duration: '10m', target: 0 },
  ],
  
  thresholds: {
    // HTTP errors should be less than 1%
    'errors': ['rate<0.01'],
    
    // 95% of requests should be below 500ms
    'http_req_duration': ['p(95)<500'],
    
    // 99% of requests should be below 2s
    'http_req_duration': ['p(99)<2000'],
    
    // Product page load time
    'product_page_duration': ['p(95)<800', 'p(99)<2000'],
    
    // API response time
    'api_response_time': ['p(95)<300', 'p(99)<1000'],
    
    // Cache hit rate should be above 80%
    'cache_hits': ['rate>0.8'],
  },
  
  // Network & Connection settings
  noConnectionReuse: false,
  noVUConnectionReuse: false,
  insecureSkipTLSVerify: true,
  
  // Batch requests
  batch: 10,
  batchPerHost: 6,
  
  // HTTP settings
  http2ProtoMinStreams: 4,
  http2ProtoMaxStreams: 100,
};

// ═══════════════════════════════════════════════════════════════════════════════
// TEST DATA
// ═══════════════════════════════════════════════════════════════════════════════

const BASE_URL = __ENV.BASE_URL || 'http://ignitestack.cloud';
const API_URL = __ENV.API_URL || 'http://api.ignitestack.cloud';

// Simulated user behaviors
const USER_SCENARIOS = [
  { weight: 40, scenario: 'browseProducts' },
  { weight: 30, scenario: 'viewProductDetails' },
  { weight: 15, scenario: 'searchProducts' },
  { weight: 10, scenario: 'browseCategories' },
  { weight: 5, scenario: 'viewHomepage' },
];

// Product IDs for testing (you can populate from your database)
const PRODUCT_IDS = Array.from({ length: 100 }, (_, i) => i + 1);
const CATEGORY_SLUGS = ['electronics', 'furniture', 'clothing', 'accessories', 'home'];

// ═══════════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════════

function randomElement(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function selectScenario() {
  const random = Math.random() * 100;
  let cumulative = 0;
  
  for (const scenario of USER_SCENARIOS) {
    cumulative += scenario.weight;
    if (random <= cumulative) {
      return scenario.scenario;
    }
  }
  
  return 'browseProducts';
}

function checkResponse(response, name) {
  const result = check(response, {
    'status is 200': (r) => r.status === 200,
    'response time < 3s': (r) => r.timings.duration < 3000,
    'has valid content': (r) => r.body.length > 0,
  });
  
  errorRate.add(!result);
  requestCounter.add(1);
  
  // Check cache headers
  if (response.headers['X-Cache'] === 'HIT') {
    cacheHitRate.add(1);
  } else {
    cacheHitRate.add(0);
  }
  
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENARIO 1: Browse Products (40% of users)
// ═══════════════════════════════════════════════════════════════════════════════

function browseProducts() {
  group('Browse Products', () => {
    const payload = JSON.stringify({
      first: 20,
      after: null,
      sortBy: { field: 'CREATED_AT', direction: 'DESC' },
      filter: {}
    });
    
    const params = {
      headers: { 'Content-Type': 'application/json' },
      tags: { scenario: 'browse_products' },
    };
    
    const startTime = Date.now();
    const response = http.post(`${API_URL}/api/products`, payload, params);
    const duration = Date.now() - startTime;
    
    apiResponseTime.add(duration);
    checkResponse(response, 'Products API');
    
    sleep(Math.random() * 3 + 2); // 2-5 seconds think time
    
    // Load more products (pagination)
    if (Math.random() > 0.5) {
      const nextPayload = JSON.stringify({
        first: 20,
        after: 'cursor-offset-20',
        sortBy: { field: 'CREATED_AT', direction: 'DESC' },
        filter: {}
      });
      
      http.post(`${API_URL}/api/products`, nextPayload, params);
      sleep(Math.random() * 2 + 1);
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENARIO 2: View Product Details (30% of users)
// ═══════════════════════════════════════════════════════════════════════════════

function viewProductDetails() {
  group('View Product Details', () => {
    const productId = randomElement(PRODUCT_IDS);
    
    const startTime = Date.now();
    const response = http.get(`${BASE_URL}/product/${productId}`, {
      tags: { scenario: 'product_details' },
    });
    const duration = Date.now() - startTime;
    
    productPageDuration.add(duration);
    checkResponse(response, 'Product Page');
    
    sleep(Math.random() * 5 + 3); // 3-8 seconds viewing time
    
    // Fetch related products
    const relatedResponse = http.get(`${API_URL}/api/recommendations/${productId}`, {
      tags: { scenario: 'recommendations' },
    });
    checkResponse(relatedResponse, 'Recommendations API');
    
    sleep(Math.random() * 2 + 1);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENARIO 3: Search Products (15% of users)
// ═══════════════════════════════════════════════════════════════════════════════

function searchProducts() {
  group('Search Products', () => {
    const searchTerms = ['laptop', 'phone', 'chair', 'table', 'camera', 'watch'];
    const term = randomElement(searchTerms);
    
    const payload = JSON.stringify({
      first: 20,
      after: null,
      sortBy: { field: 'RELEVANCE', direction: 'DESC' },
      filter: { search: term }
    });
    
    const params = {
      headers: { 'Content-Type': 'application/json' },
      tags: { scenario: 'search' },
    };
    
    const response = http.post(`${API_URL}/api/products`, payload, params);
    checkResponse(response, 'Search API');
    
    sleep(Math.random() * 4 + 2);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENARIO 4: Browse Categories (10% of users)
// ═══════════════════════════════════════════════════════════════════════════════

function browseCategories() {
  group('Browse Categories', () => {
    const slug = randomElement(CATEGORY_SLUGS);
    
    const response = http.get(`${BASE_URL}/category/${slug}`, {
      tags: { scenario: 'category' },
    });
    checkResponse(response, 'Category Page');
    
    sleep(Math.random() * 3 + 2);
    
    // Fetch category products via API
    const payload = JSON.stringify({
      first: 20,
      after: null,
      sortBy: { field: 'CREATED_AT', direction: 'DESC' },
      filter: { category: slug }
    });
    
    const apiResponse = http.post(`${API_URL}/api/products`, payload, {
      headers: { 'Content-Type': 'application/json' },
      tags: { scenario: 'category_products' },
    });
    checkResponse(apiResponse, 'Category Products API');
    
    sleep(Math.random() * 2 + 1);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// SCENARIO 5: View Homepage (5% of users)
// ═══════════════════════════════════════════════════════════════════════════════

function viewHomepage() {
  group('View Homepage', () => {
    const response = http.get(BASE_URL, {
      tags: { scenario: 'homepage' },
    });
    checkResponse(response, 'Homepage');
    
    sleep(Math.random() * 2 + 1);
    
    // Fetch featured products
    const payload = JSON.stringify({
      first: 10,
      after: null,
      sortBy: { field: 'RATING', direction: 'DESC' },
      filter: { featured: true }
    });
    
    const featuredResponse = http.post(`${API_URL}/api/products`, payload, {
      headers: { 'Content-Type': 'application/json' },
      tags: { scenario: 'featured_products' },
    });
    checkResponse(featuredResponse, 'Featured Products API');
    
    sleep(Math.random() * 3 + 1);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN TEST FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════

export default function() {
  const scenario = selectScenario();
  
  switch (scenario) {
    case 'browseProducts':
      browseProducts();
      break;
    case 'viewProductDetails':
      viewProductDetails();
      break;
    case 'searchProducts':
      searchProducts();
      break;
    case 'browseCategories':
      browseCategories();
      break;
    case 'viewHomepage':
      viewHomepage();
      break;
  }
  
  // Random sleep between scenarios (1-3 seconds)
  sleep(Math.random() * 2 + 1);
}

// ═══════════════════════════════════════════════════════════════════════════════
// SETUP & TEARDOWN
// ═══════════════════════════════════════════════════════════════════════════════

export function setup() {
  console.log('🚀 Starting load test for 700K concurrent users...');
  console.log(`📍 Target URL: ${BASE_URL}`);
  console.log(`📍 API URL: ${API_URL}`);
  
  // Warm-up request
  const warmup = http.get(BASE_URL);
  if (warmup.status !== 200) {
    throw new Error('Warmup request failed. Check if services are running.');
  }
  
  return { startTime: Date.now() };
}

export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000 / 60;
  console.log(`✅ Load test completed in ${duration.toFixed(2)} minutes`);
}
