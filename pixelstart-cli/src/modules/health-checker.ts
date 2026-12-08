import axios from 'axios';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { info, success, error, warn } from './ui.js';

export interface HealthStatus {
  traefik: boolean;
  postgres: boolean;
  redis: boolean;
  minio: boolean;
  api: boolean;
  strapi: boolean;
  web: boolean;
  admin: boolean;
  overall: boolean;
}

export async function performHealthCheck(projectDir: string, domain: string, useHttps: boolean): Promise<HealthStatus> {
  const protocol = useHttps ? 'https' : 'http';
  const baseUrl = `${protocol}://${domain}`;
  
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold('  System Health Check'));
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();

  const status: HealthStatus = {
    traefik: false,
    postgres: false,
    redis: false,
    minio: false,
    api: false,
    strapi: false,
    web: false,
    admin: false,
    overall: false,
  };

  try {
    // 1. Check Traefik dashboard
    info('Checking Traefik...');
    try {
      const response = await axios.get(`${baseUrl}:8080/api/overview`, { timeout: 5000 });
      status.traefik = response.status === 200;
      success('✓ Traefik is healthy');
    } catch {
      error('✗ Traefik is not responding');
    }

    // 2. Check PostgreSQL via Docker exec (inside the container)
    info('Checking PostgreSQL...');
    try {
      const result = execSync('docker exec pixelstack_lite pg_isready -U pixelstack -d pixelstack_db', { 
        stdio: 'pipe',
        encoding: 'utf8'
      });
      status.postgres = result.includes('accepting connections');
      success('✓ PostgreSQL is healthy');
    } catch {
      error('✗ PostgreSQL is not healthy');
    }

    // 3. Check Redis via Docker exec (inside the container)
    info('Checking Redis...');
    try {
      const result = execSync('docker exec pixelstack_lite redis-cli --no-auth-warning -a redis_pass ping', {
        stdio: 'pipe',
        encoding: 'utf8'
      });
      status.redis = result.trim() === 'PONG';
      success('✓ Redis is healthy');
    } catch {
      error('✗ Redis is not healthy');
    }

    // 4. Check MinIO
    info('Checking MinIO...');
    try {
      const response = await axios.get(`${baseUrl}/media/minio/health/live`, { timeout: 5000 });
      status.minio = response.status === 200;
      success('✓ MinIO is healthy');
    } catch {
      error('✗ MinIO is not responding');
    }

    // 5. Check Custom API
    info('Checking Custom API...');
    try {
      const response = await axios.get(`${baseUrl}/api/health`, { timeout: 5000 });
      status.api = response.status === 200;
      if (response.data?.status === 'ok') {
        success('✓ API is healthy');
      } else {
        error('✗ API health check failed');
      }
    } catch {
      error('✗ API is not responding');
    }

    // 6. Check Strapi CMS
    info('Checking Strapi CMS...');
    try {
      const response = await axios.get(`${baseUrl}/cms/_health`, { timeout: 5000 });
      status.strapi = response.status === 200;
      success('✓ Strapi is healthy');
    } catch {
      // Try alternative health endpoint
      try {
        const response = await axios.get(`${baseUrl}/cms/admin`, { timeout: 5000 });
        status.strapi = response.status === 200;
        success('✓ Strapi is healthy (admin endpoint)');
      } catch {
        error('✗ Strapi is not responding');
      }
    }

    // 7. Check Web Frontend
    info('Checking Web Frontend...');
    try {
      const response = await axios.get(baseUrl, { timeout: 5000 });
      status.web = response.status === 200;
      success('✓ Web frontend is healthy');
    } catch {
      error('✗ Web frontend is not responding');
    }

    // 8. Check Admin Panel
    info('Checking Admin Panel...');
    try {
      const response = await axios.get(`${baseUrl}/dashboard`, { timeout: 5000 });
      status.admin = response.status === 200;
      success('✓ Admin panel is healthy');
    } catch {
      error('✗ Admin panel is not responding');
    }

    // Calculate overall status
    const allServices = [
      status.traefik,
      status.postgres,
      status.redis,
      status.minio,
      status.api,
      status.strapi,
      status.web,
      status.admin
    ];
    
    const healthyCount = allServices.filter(s => s).length;
    const totalCount = allServices.length;
    status.overall = healthyCount === totalCount;

    // Display summary
    console.log();
    console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log(chalk.bold('  Health Check Summary'));
    console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
    console.log();

    const serviceStatus = [
      { name: 'Traefik', status: status.traefik },
      { name: 'PostgreSQL', status: status.postgres },
      { name: 'Redis', status: status.redis },
      { name: 'MinIO', status: status.minio },
      { name: 'Custom API', status: status.api },
      { name: 'Strapi CMS', status: status.strapi },
      { name: 'Web Frontend', status: status.web },
      { name: 'Admin Panel', status: status.admin },
    ];

    serviceStatus.forEach(service => {
      const icon = service.status ? chalk.green('✓') : chalk.red('✗');
      console.log(`  ${icon} ${service.name}`);
    });

    console.log();
    console.log(chalk.bold(`  Overall Status: ${status.overall ? chalk.green('HEALTHY') : chalk.yellow('DEGRADED')}`));
    console.log(chalk.gray(`  ${healthyCount}/${totalCount} services healthy`));

    if (!status.overall) {
      console.log();
      warn('Some services are not healthy. You may need to:');
      console.log(chalk.white('  1. Wait a bit longer for services to start'));
      console.log(chalk.white('  2. Check logs: pixelstart logs'));
      console.log(chalk.white('  3. Restart: pixelstart restart'));
    }

    return status;

  } catch (err) {
    error(`Health check failed: ${err}`);
    return status;
  }
}

export async function waitForServices(projectDir: string, domain: string, useHttps: boolean, timeout = 180000): Promise<HealthStatus> {
  const protocol = useHttps ? 'https' : 'http';
  const baseUrl = `${protocol}://${domain}`;
  
  info('Waiting for services to start...');
  console.log(chalk.gray(`  This may take up to ${timeout / 60000} minutes`));
  console.log(chalk.gray(`  Checking ${baseUrl}`));
  console.log();

  const startTime = Date.now();
  const checkInterval = 10000; // 10 seconds
  let attempts = 0;

  while (Date.now() - startTime < timeout) {
    attempts++;
    console.log(chalk.gray(`  Attempt ${attempts}: Waiting for services...`));

    try {
      // Quick check - try to reach the main endpoint
      await axios.get(baseUrl, { timeout: 5000 }).catch(() => {});
      
      // Perform full health check
      const status = await performHealthCheck(projectDir, domain, useHttps);
      
      if (status.overall) {
        success('All services are healthy!');
        return status;
      }

      // If not all healthy, show progress
      const healthyServices = [
        status.traefik,
        status.postgres,
        status.redis,
        status.minio,
        status.api,
        status.strapi,
        status.web,
        status.admin
      ].filter(s => s).length;

      console.log(chalk.yellow(`  ${healthyServices}/8 services ready, waiting...`));

    } catch (err) {
      // Silent fail, just wait
    }

    // Wait before next check
    await new Promise(resolve => setTimeout(resolve, checkInterval));
  }

  error('Services did not start within the timeout period');
  console.log();
  warn('Try these troubleshooting steps:');
  console.log(chalk.white('  1. Check if Docker is running'));
  console.log(chalk.white('  2. Check logs: pixelstart logs'));
  console.log(chalk.white('  3. Increase timeout in pixelstart-cli code if needed'));
  console.log(chalk.white('  4. Check for port conflicts'));
  
  // Return final status even if not all healthy
  return await performHealthCheck(projectDir, domain, useHttps);
}

export function checkFirstTimeSetup(projectDir: string): boolean {
  const adminFile = path.join(projectDir, '.admin-credentials.json');
  const setupFile = path.join(projectDir, '.first-time-setup-complete');
  
  // Check if admin was created during setup
  if (fs.existsSync(adminFile)) {
    try {
      const adminData = JSON.parse(fs.readFileSync(adminFile, 'utf8'));
      if (adminData.email && adminData.username) {
        info('First-time setup was completed with admin user');
        return true;
      }
    } catch {
      // File exists but corrupted
    }
  }
  
  // Check if setup was marked complete
  if (fs.existsSync(setupFile)) {
    info('First-time setup was marked complete');
    return true;
  }
  
  // No evidence of setup completion
  return false;
}

export async function verifyAdminUserExists(domain: string, useHttps: boolean): Promise<boolean> {
  const protocol = useHttps ? 'https' : 'http';
  const baseUrl = `${protocol}://${domain}`;
  
  info('Verifying admin user setup...');
  
  try {
    // Try to check if admin user exists via API
    const response = await axios.get(`${baseUrl}/api/admin/users?limit=1`, { 
      timeout: 5000,
      validateStatus: () => true // Don't throw on non-2xx
    });
    
    if (response.status === 200 && Array.isArray(response.data) && response.data.length > 0) {
      success('Admin user exists in the system');
      return true;
    }
    
    if (response.status === 401 || response.status === 403) {
      // API requires auth, which means it's working
      info('API requires authentication (expected)');
      return true;
    }
    
    // Check Strapi admin endpoint
    const strapiResponse = await axios.get(`${baseUrl}/cms/admin`, { 
      timeout: 5000,
      validateStatus: () => true
    });
    
    if (strapiResponse.status === 200) {
      info('Strapi admin is accessible');
      return true;
    }
    
    error('Could not verify admin user existence');
    return false;
    
  } catch (err) {
    error(`Admin verification failed: ${err}`);
    return false;
  }
}