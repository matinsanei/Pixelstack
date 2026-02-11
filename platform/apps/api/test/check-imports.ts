#!/usr/bin/env tsx

/**
 * Test Script - Check All New Files for Import/Syntax Errors
 */

import { logger } from '../src/utils/logger.js';

console.log('🔍 Testing new files for import/syntax errors...\n');

const testFiles = [
  // Repositories
  { path: '../src/repositories/productMetadata.repository.js', name: 'ProductMetadata Repository' },
  { path: '../src/repositories/events.repository.js', name: 'Events Repository' },
  
  // Services
  { path: '../src/services/query-cache.service.js', name: 'Query Cache Service' },
  { path: '../src/config/database-pool.js', name: 'Database Pool Config' },
  { path: '../src/services/performance-monitor.service.js', name: 'Performance Monitor' },
  
  // Controllers
  { path: '../src/controllers/db-monitoring.controller.js', name: 'DB Monitoring Controller' },
  { path: '../src/controllers/metrics.controller.js', name: 'Metrics Controller' },
  { path: '../src/controllers/query-analyzer.controller.js', name: 'Query Analyzer Controller' },
  
  // Routes
  { path: '../src/routes/db-monitoring.routes.js', name: 'DB Monitoring Routes' },
  { path: '../src/routes/metrics.routes.js', name: 'Metrics Routes' },
];

let passed = 0;
let failed = 0;

for (const file of testFiles) {
  try {
    console.log(`Testing: ${file.name}...`);
    await import(file.path);
    console.log(`✅ ${file.name} - OK\n`);
    passed++;
  } catch (error) {
    console.error(`❌ ${file.name} - FAILED`);
    console.error(`   Error: ${error.message}\n`);
    failed++;
  }
}

console.log('\n' + '='.repeat(60));
console.log(`📊 Test Results: ${passed} passed, ${failed} failed`);
console.log('='.repeat(60));

if (failed > 0) {
  console.error('\n❌ Some files have errors. Please fix them before building.');
  process.exit(1);
} else {
  console.log('\n✅ All files are valid!');
  process.exit(0);
}
