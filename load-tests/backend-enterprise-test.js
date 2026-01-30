import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter, Gauge } from 'k6/metrics';
import { htmlReport } from "https://raw.githubusercontent.com/benc-uk/k6-reporter/main/dist/bundle.js";
import { textSummary } from "https://jslib.k6.io/k6-summary/0.0.1/index.js";

// =============================================
// Custom Metrics
// =============================================
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');
const successCounter = new Counter('success_count');
const failCounter = new Counter('fail_count');
const dbPoolUtilization = new Gauge('db_pool_utilization');
const cacheHitRate = new Gauge('cache_hit_rate');

// =============================================
// Test Configuration
// =============================================
export const options = {
  scenarios: {
    // Scenario 1: Ramp-up test (محاکمه افزایش تدریجی کاربران)
    rampup: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 100 },   // Warm-up
        { duration: '5m', target: 500 },   // Ramp to 500
        { duration: '5m', target: 1000 },  // Ramp to 1k
        { duration: '10m', target: 1000 }, // Hold at 1k
        { duration: '5m', target: 2000 },  // Spike to 2k
        { duration: '5m', target: 2000 },  // Hold spike
        { duration: '3m', target: 0 },     // Ramp down
      ],
      gracefulRampDown: '30s',
    },
    
    // Scenario 2: Constant load (بار ثابت برای stability test)
    constant: {
      executor: 'constant-vus',
      vus: 500,
      duration: '10m',
      startTime: '35m', // بعد از rampup
    },
    
    // Scenario 3: Spike test (تست spike ناگهانی)
    spike: {
      executor: 'ramping-vus',
      startTime: '45m',
      stages: [
        { duration: '10s', target: 3000 }, // Sudden spike
        { duration: '1m', target: 3000 },  // Hold
        { duration: '10s', target: 0 },    // Drop
      ],
    },
  },
  
  thresholds: {
    // Response time thresholds
    'http_req_duration': ['p(95)<500', 'p(99)<1000'],
    'http_req_duration{endpoint:health}': ['p(95)<100'],
    'http_req_duration{endpoint:layout}': ['p(95)<300'],
    'http_req_duration{endpoint:products}': ['p(95)<500'],
    'http_req_duration{endpoint:search}': ['p(95)<400'],
    
    // Error rate thresholds
    'http_req_failed': ['rate<0.01'], // < 1% errors
    'errors': ['rate<0.01'],
    
    // Request rate
    'http_reqs': ['rate>100'], // > 100 req/s
    
    // Success rate
    'checks': ['rate>0.99'], // > 99% success
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const API_URL = `${BASE_URL}/api`;

// =============================================
// Helper Functions
// =============================================
function makeRequest(method, url, body = null, tags = {}) {
  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    tags: tags,
  };
  
  let res;
  if (method === 'GET') {
    res = http.get(url, params);
  } else if (method === 'POST') {
    res = http.post(url, body ? JSON.stringify(body) : null, params);
  }
  
  return res;
}

function checkResponse(res, expectedStatus = 200, endpoint = 'unknown') {
  const success = check(res, {
    [`${endpoint} status is ${expectedStatus}`]: (r) => r.status === expectedStatus,
    [`${endpoint} response time < 1s`]: (r) => r.timings.duration < 1000,
    [`${endpoint} has body`]: (r) => r.body && r.body.length > 0,
  });
  
  // Update metrics
  if (success) {
    successCounter.add(1);
  } else {
    failCounter.add(1);
  }
  errorRate.add(!success ? 1 : 0);
  responseTime.add(res.timings.duration);
  
  return success;
}

// =============================================
// Test Scenarios
// =============================================
export default function () {
  // Group 1: Health & Monitoring
  group('Health & Monitoring', function () {
    let res = makeRequest('GET', `${API_URL}/health`, null, { endpoint: 'health' });
    checkResponse(res, 200, 'health');
    
    // DB Pool Stats
    res = makeRequest('GET', `${API_URL}/db/pool-stats`, null, { endpoint: 'db-pool' });
    if (checkResponse(res, 200, 'db-pool')) {
      try {
        const data = JSON.parse(res.body);
        if (data.pool && data.pool.utilization) {
          const util = parseFloat(data.pool.utilization);
          dbPoolUtilization.add(util);
        }
      } catch (e) {
        // Ignore parse errors
      }
    }
    
    // DB Health
    res = makeRequest('GET', `${API_URL}/db/health`, null, { endpoint: 'db-health' });
    checkResponse(res, 200, 'db-health');
  });
  
  sleep(0.5);
  
  // Group 2: Layout & Homepage
  group('Layout & Content', function () {
    const res = makeRequest('GET', `${API_URL}/layout/homepage`, null, { endpoint: 'layout' });
    checkResponse(res, 200, 'layout-homepage');
  });
  
  sleep(0.5);
  
  // Group 3: Products
  group('Products', function () {
    // Get products list
    const body = {
      first: 20,
      sortBy: { field: 'NAME', direction: 'ASC' }
    };
    const res = makeRequest('POST', `${API_URL}/products`, body, { endpoint: 'products' });
    checkResponse(res, 200, 'products-list');
  });
  
  sleep(0.5);
  
  // Group 4: Search
  group('Search', function () {
    const searches = ['پلاستیک', 'ظرف', 'سطل', 'کاسه'];
    const query = searches[Math.floor(Math.random() * searches.length)];
    
    const res = makeRequest('GET', `${API_URL}/search?q=${encodeURIComponent(query)}`, null, { endpoint: 'search' });
    checkResponse(res, 200, 'search');
  });
  
  sleep(0.5);
  
  // Group 5: Filters
  group('Filters', function () {
    const res = makeRequest('GET', `${API_URL}/filters/metadata`, null, { endpoint: 'filters' });
    checkResponse(res, 200, 'filters');
  });
  
  sleep(1);
  
  // Randomly test some endpoints to create realistic traffic patterns
  const rand = Math.random();
  if (rand < 0.3) {
    // 30% chance: Blog
    const res = makeRequest('GET', `${API_URL}/blog/latest`, null, { endpoint: 'blog' });
    checkResponse(res, 200, 'blog');
  } else if (rand < 0.5) {
    // 20% chance: SEO
    const res = makeRequest('GET', `${API_URL}/seo/homepage`, null, { endpoint: 'seo' });
    checkResponse(res, 200, 'seo');
  } else if (rand < 0.7) {
    // 20% chance: Suggestions
    const res = makeRequest('GET', `${API_URL}/suggestions?q=پل`, null, { endpoint: 'suggestions' });
    checkResponse(res, 200, 'suggestions');
  }
  
  sleep(1);
}

// =============================================
// Setup & Teardown
// =============================================
export function setup() {
  console.log('🚀 Starting load test...');
  console.log(`Target: ${BASE_URL}`);
  console.log(`Scenarios: rampup, constant, spike`);
  return { startTime: new Date().toISOString() };
}

export function teardown(data) {
  console.log('✅ Load test completed!');
  console.log(`Started at: ${data.startTime}`);
  console.log(`Ended at: ${new Date().toISOString()}`);
}

// =============================================
// Report Generation
// =============================================
export function handleSummary(data) {
  return {
    'summary.html': htmlReport(data),
    'stdout': textSummary(data, { indent: ' ', enableColors: true }),
    'summary.json': JSON.stringify(data),
  };
}
