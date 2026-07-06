#!/usr/bin/env tsx
/**
 * @fileoverview Bootstrap Script - Auto-Environment Detection
 * @module scripts/bootstrap
 * 
 * Detects Docker network and generates .env.development with correct URLs
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';

const execAsync = promisify(exec);

interface DockerNetwork {
  postgres?: string;
  redis?: string;
  gateway?: string;
}

/**
 * Detect Docker network IPs
 */
async function detectDockerNetwork(): Promise<DockerNetwork> {
  const network: DockerNetwork = {};

  try {
    // Try to get PostgreSQL container IP
    try {
      const { stdout: pgIP } = await execAsync(
        "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' postgres 2>/dev/null || echo ''"
      );
      if (pgIP.trim()) {
        network.postgres = pgIP.trim();
        console.log(`✅ Found PostgreSQL at ${network.postgres}`);
      }
    } catch {}

    // Try to get Redis container IP
    try {
      const { stdout: redisIP } = await execAsync(
        "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' redis 2>/dev/null || echo ''"
      );
      if (redisIP.trim()) {
        network.redis = redisIP.trim();
        console.log(`✅ Found Redis at ${network.redis}`);
      }
    } catch {}

    // Get Docker bridge gateway (usually 172.17.0.1)
    try {
      const { stdout: gateway } = await execAsync(
        "docker network inspect bridge -f '{{(index .IPAM.Config 0).Gateway}}' 2>/dev/null || echo '172.17.0.1'"
      );
      network.gateway = gateway.trim();
      console.log(`✅ Docker gateway: ${network.gateway}`);
    } catch {
      network.gateway = '172.17.0.1';
    }
  } catch (error: any) {
    console.warn('⚠️  Could not detect Docker network:', error.message);
  }

  return network;
}

/**
 * Check if containers are running
 */
async function checkContainersRunning(): Promise<{ postgres: boolean; redis: boolean }> {
  const status = { postgres: false, redis: false };

  try {
    const { stdout: pgStatus } = await execAsync(
      "docker ps --filter 'name=postgres' --format '{{.Names}}' 2>/dev/null || echo ''"
    );
    status.postgres = pgStatus.includes('postgres');

    const { stdout: redisStatus } = await execAsync(
      "docker ps --filter 'name=redis' --format '{{.Names}}' 2>/dev/null || echo ''"
    );
    status.redis = redisStatus.includes('redis');
  } catch {}

  return status;
}

/**
 * Generate .env.development file
 */
function generateEnvFile(network: DockerNetwork): void {
  const envPath = resolve(process.cwd(), '.env.development');
  
  // Build DATABASE_URL
  let databaseUrl = 'postgresql://artemis_user:artemis_password@localhost:5432/artemis';
  if (network.postgres) {
    databaseUrl = `postgresql://artemis_user:artemis_password@${network.postgres}:5432/artemis`;
  } else if (network.gateway) {
    // Try gateway IP (host access from container)
    databaseUrl = `postgresql://artemis_user:artemis_password@${network.gateway}:5432/artemis`;
  }

  // Build Redis host
  let redisHost = 'localhost';
  if (network.redis) {
    redisHost = network.redis;
  } else if (network.gateway) {
    redisHost = network.gateway;
  }

  const envContent = `# Artemis API - Auto-Generated Development Environment
# Generated: ${new Date().toISOString()}
# Network Detection: ${JSON.stringify(network)}

# Server
PORT=3100
NODE_ENV=development

# Development Mode (bypass auth, auto-fallback)
DEV_MODE=true

# Database (PostgreSQL) - Fallback to SQLite if unreachable
DATABASE_URL=${databaseUrl}
SQLITE_DB_PATH=./artemis_dev.db

# Redis Cache - Fallback to in-memory Map if unreachable
REDIS_HOST=${redisHost}
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# Authentication (bypassed in DEV_MODE)
JWT_SECRET=dev-secret-key-change-in-production-min-32-chars
JWT_EXPIRES_IN=7d
API_KEY_SALT_ROUNDS=12

# Frontend
FRONTEND_URL=http://localhost:5173

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
CODEGEN_RATE_LIMIT_WINDOW_MS=60000
CODEGEN_RATE_LIMIT_MAX=20

# Caching
CACHE_TTL_SECONDS=3600

# Logging
LOG_LEVEL=debug
LOG_PRETTY=true

# CORS
CORS_ORIGIN=http://localhost:5173,http://localhost:3000

# Development Features
ENABLE_DEV_ROUTES=true
SKIP_AUTH_IN_DEV=true
AUTO_FALLBACK_DB=true
AUTO_FALLBACK_CACHE=true
`;

  writeFileSync(envPath, envContent, 'utf-8');
  console.log(`\n✅ Generated ${envPath}`);
}

/**
 * Main bootstrap function
 */
async function bootstrap(): Promise<void> {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 ARTEMIS API - DEVELOPMENT BOOTSTRAP');
  console.log('='.repeat(60) + '\n');

  // Check if running in correct directory
  if (!existsSync('./package.json')) {
    console.error('❌ Error: Must run from artemis-api directory');
    console.error('   Run: cd cms-middleware/apps/artemis-api && pnpm bootstrap');
    process.exit(1);
  }

  // Check container status
  console.log('🔍 Checking Docker containers...\n');
  const containerStatus = await checkContainersRunning();
  
  if (containerStatus.postgres) {
    console.log('✅ PostgreSQL container is running');
  } else {
    console.log('⚠️  PostgreSQL container not found (will use SQLite fallback)');
  }

  if (containerStatus.redis) {
    console.log('✅ Redis container is running');
  } else {
    console.log('⚠️  Redis container not found (will use in-memory cache)');
  }

  // Detect network
  console.log('\n🔍 Detecting Docker network...\n');
  const network = await detectDockerNetwork();

  // Generate .env.development
  console.log('\n📝 Generating configuration...\n');
  generateEnvFile(network);

  // Print instructions
  console.log('\n' + '='.repeat(60));
  console.log('✅ BOOTSTRAP COMPLETE');
  console.log('='.repeat(60));
  console.log('\n📋 Next Steps:\n');
  console.log('  1. Review .env.development file');
  console.log('  2. Start services (if needed):');
  console.log('     docker-compose up -d postgres redis');
  console.log('  3. Run migrations:');
  console.log('     pnpm db:migrate');
  console.log('  4. Start development server:');
  console.log('     pnpm dev');
  console.log('\n💡 Dev Mode Features:');
  console.log('  - Auto SQLite fallback if PostgreSQL unavailable');
  console.log('  - In-memory cache if Redis unavailable');
  console.log('  - Auth bypass for /api/codegen/generate');
  console.log('  - Hot-swap testing: POST /api/dev/test-generator');
  console.log('  - System info: GET /api/dev/system-info');
  console.log('\n🎯 Frictionless development ready!\n');
}

bootstrap().catch((error) => {
  console.error('❌ Bootstrap failed:', error.message);
  process.exit(1);
});
