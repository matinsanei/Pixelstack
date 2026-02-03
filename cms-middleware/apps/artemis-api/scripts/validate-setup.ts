#!/usr/bin/env tsx
/**
 * @fileoverview Setup Validation Script
 * @module scripts/validate-setup
 * 
 * Validates Artemis API configuration and dependencies with auto-fallback detection
 */

import 'dotenv/config';
import { componentRegistry } from '../src/services/component-registry.service.js';
import { _logger } from '../src/config/logger.js';

interface ValidationResult {
  component: string;
  status: 'pass' | 'fail' | 'warn';
  message: string;
  details?: any;
}

const results: ValidationResult[] = [];

async function validateEnvironment(): Promise<void> {
  console.log('\n🔍 Validating Environment Variables...\n');

  const requiredEnvVars = [
    'DATABASE_URL',
    'REDIS_HOST',
    'JWT_SECRET',
  ];

  const optionalEnvVars = [
    'REDIS_PASSWORD',
    'FRONTEND_URL',
    'CACHE_TTL_SECONDS',
  ];

  const safeDefaults: Record<string, string> = {
    DATABASE_URL: 'postgresql://artemis_user:artemis_password@localhost:5432/artemis',
    REDIS_HOST: 'localhost',
    JWT_SECRET: 'dev-secret-key-change-in-production-min-32-chars',
    DEV_MODE: 'true',
    NODE_ENV: 'development',
  };

  // Check required with auto-default in dev mode
  const isDev = process.env.NODE_ENV === 'development' || process.env.DEV_MODE === 'true';
  
  requiredEnvVars.forEach(varName => {
    if (process.env[varName]) {
      results.push({
        component: 'Environment',
        status: 'pass',
        message: `✅ ${varName} is set`,
      });
    } else if (isDev && safeDefaults[varName]) {
      results.push({
        component: 'Environment',
        status: 'warn',
        message: `⚠️  ${varName} missing - using dev default: ${safeDefaults[varName].substring(0, 30)}...`,
      });
      // Apply default
      process.env[varName] = safeDefaults[varName];
    } else {
      results.push({
        component: 'Environment',
        status: 'fail',
        message: `❌ ${varName} is missing`,
      });
    }
  });

  // Check optional
  optionalEnvVars.forEach(varName => {
    if (process.env[varName]) {
      results.push({
        component: 'Environment',
        status: 'pass',
        message: `✅ ${varName} is set`,
      });
    } else {
      results.push({
        component: 'Environment',
        status: 'warn',
        message: `⚠️  ${varName} not set (using default)`,
      });
    }
  });

  // Check DEV_MODE
  if (isDev) {
    results.push({
      component: 'Environment',
      status: 'pass',
      message: '✅ DEV_MODE enabled - auto-fallback active',
    });
  }
}

async function validateDatabase(): Promise<void> {
  console.log('\n🔍 Validating Database Connection...\n');

  try {
    const { testConnection, getDatabaseMode, getConnectionInfo } = await import('../src/db/connection.js');
    const connected = await testConnection();
    
    if (connected) {
      const mode = getDatabaseMode();
      const info = getConnectionInfo();
      
      if (mode === 'sqlite') {
        results.push({
          component: 'Database',
          status: 'warn',
          message: `⚠️  Using SQLite fallback: ${info.database || './artemis_dev.db'}`,
        });
        results.push({
          component: 'Database',
          status: 'pass',
          message: '✅ SQLite connection successful',
        });
      } else {
        results.push({
          component: 'Database',
          status: 'pass',
          message: `✅ PostgreSQL connection successful (${info.host}:${info.port})`,
          details: {
            url: process.env.DATABASE_URL?.replace(/:\/\/.*@/, '://***@'),
          },
        });
      }
    } else {
      results.push({
        component: 'Database',
        status: 'fail',
        message: '❌ Database connection failed (both PostgreSQL and SQLite)',
      });
    }
  } catch (error: any) {
    results.push({
      component: 'Database',
      status: 'fail',
      message: '❌ Database error',
      details: error.message,
    });
  }
}

async function validateRedis(): Promise<void> {
  console.log('\n🔍 Validating Redis Connection...\n');

  try {
    const { createCacheService } = await import('../src/services/cache.service.js');
    const cache = await createCacheService();
    
    const isHealthy = await cache.healthCheck();
    
    if (isHealthy) {
      // Check if it's mock or real Redis
      const stats = await cache.getStats();
      const isMock = stats && 'type' in stats && stats.type === 'mock';
      
      if (isMock) {
        results.push({
          component: 'Redis',
          status: 'warn',
          message: '⚠️  Using in-memory cache (Redis unavailable)',
        });
        results.push({
          component: 'Redis',
          status: 'pass',
          message: '✅ Mock cache service active',
        });
      } else {
        results.push({
          component: 'Redis',
          status: 'pass',
          message: '✅ Redis connection successful',
          details: {
            host: process.env.REDIS_HOST || 'localhost',
            port: process.env.REDIS_PORT || '6379',
          },
        });
      }
    } else {
      results.push({
        component: 'Redis',
        status: 'fail',
        message: '❌ Cache service health check failed',
      });
    }
  } catch (error: any) {
    results.push({
      component: 'Redis',
      status: 'warn',
      message: '⚠️  Redis connection failed (non-critical)',
      details: error.message,
    });
  }
}

async function validateComponentRegistry(): Promise<void> {
  console.log('\n🔍 Validating Component Registry...\n');

  const expectedComponents = ['PixelButton', 'PixelCard', 'PixelHero'];
  
  expectedComponents.forEach(componentId => {
    const exists = componentRegistry.hasComponent(componentId);
    if (exists) {
      const component = componentRegistry.getComponent(componentId);
      results.push({
        component: 'Registry',
        status: 'pass',
        message: `✅ ${componentId} registered`,
        details: {
          importPath: component?.importPath,
          propsCount: component?.props.length,
        },
      });
    } else {
      results.push({
        component: 'Registry',
        status: 'fail',
        message: `❌ ${componentId} not found`,
      });
    }
  });

  const allComponents = componentRegistry.getAllComponents();
  results.push({
    component: 'Registry',
    status: 'pass',
    message: `✅ Total components registered: ${allComponents.length}`,
  });
}

async function validateCodeGenerator(): Promise<void> {
  console.log('\n🔍 Validating Code Generator...\n');

  try {
    const { createCodeGenerator } = await import('../src/codegen/generator.js');
    
    const generator = createCodeGenerator({
      framework: 'nextjs',
      typescript: true,
      useAbsoluteImports: true,
    });

    const testCanvas = {
      name: 'ValidationTest',
      elements: [
        {
          id: '1',
          type: 'button',
          attributes: {
            onClick: '() => {}',
          },
          children: [],
        },
      ],
    };

    const code = await generator.generate(testCanvas as any);
    
    if (code.includes("'use client'")) {
      results.push({
        component: 'Generator',
        status: 'pass',
        message: '✅ Client directive detection works',
      });
    } else {
      results.push({
        component: 'Generator',
        status: 'fail',
        message: '❌ Client directive not added',
      });
    }

    if (code.includes('ValidationTest')) {
      results.push({
        component: 'Generator',
        status: 'pass',
        message: '✅ Component generation works',
        details: {
          codeSize: code.length,
        },
      });
    } else {
      results.push({
        component: 'Generator',
        status: 'fail',
        message: '❌ Component generation failed',
      });
    }
  } catch (error: any) {
    results.push({
      component: 'Generator',
      status: 'fail',
      message: '❌ Generator error',
      details: error.message,
    });
  }
}

function printResults(): void {
  console.log('\n' + '='.repeat(60));
  console.log('📊 VALIDATION RESULTS');
  console.log('='.repeat(60) + '\n');

  const grouped = results.reduce((acc, result) => {
    if (!acc[result.component]) {
      acc[result.component] = [];
    }
    acc[result.component].push(result);
    return acc;
  }, {} as Record<string, ValidationResult[]>);

  Object.entries(grouped).forEach(([component, componentResults]) => {
    console.log(`\n📦 ${component}:`);
    componentResults.forEach(result => {
      console.log(`   ${result.message}`);
      if (result.details) {
        console.log(`      Details: ${JSON.stringify(result.details, null, 2)}`);
      }
    });
  });

  const passCount = results.filter(r => r.status === 'pass').length;
  const failCount = results.filter(r => r.status === 'fail').length;
  const warnCount = results.filter(r => r.status === 'warn').length;

  console.log('\n' + '='.repeat(60));
  console.log(`✅ Passed: ${passCount}`);
  console.log(`❌ Failed: ${failCount}`);
  console.log(`⚠️  Warnings: ${warnCount}`);
  console.log('='.repeat(60) + '\n');

  if (failCount > 0) {
    console.log('❌ Validation FAILED. Please fix the issues above.\n');
    process.exit(1);
  } else if (warnCount > 0) {
    console.log('⚠️  Validation passed with warnings.\n');
    process.exit(0);
  } else {
    console.log('✅ All validations PASSED!\n');
    process.exit(0);
  }
}

async function main(): Promise<void> {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 ARTEMIS API - SETUP VALIDATION');
  console.log('='.repeat(60));

  try {
    await validateEnvironment();
    await validateDatabase();
    await validateRedis();
    await validateComponentRegistry();
    await validateCodeGenerator();
  } catch (error: any) {
    console.error('\n❌ Validation failed with error:', error.message);
    process.exit(1);
  } finally {
    printResults();
  }
}

main();
