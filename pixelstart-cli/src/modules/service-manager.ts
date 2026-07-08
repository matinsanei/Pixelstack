import { execSync, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import { info, success, error, warn } from './ui.js';

export async function startServices(projectDir: string): Promise<boolean> {
  const composeFile = path.join(projectDir, 'docker-compose.yml');
  
  if (!fs.existsSync(composeFile)) {
    error('docker-compose.yml not found');
    info('Run `pixelstart init` first or create docker-compose.yml manually');
    return false;
  }

  // Read environment variables
  const envPath = path.join(projectDir, '.env');
  if (!fs.existsSync(envPath)) {
    error('.env file not found');
    return false;
  }

  const envContent = fs.readFileSync(envPath, 'utf8');
  const domainMatch = envContent.match(/DOMAIN=([^\n]+)/);
  const httpsMatch = envContent.match(/USE_HTTPS=([^\n]+)/);
  
  const domain = domainMatch ? domainMatch[1].trim() : 'pixelstack.test';
  const useHttps = httpsMatch ? httpsMatch[1].trim() === 'true' : false;

  info('Starting PixelStack services...');
  
  try {
    execSync(`docker compose -f ${composeFile} up -d`, { 
      stdio: 'inherit',
      cwd: projectDir 
    });
    
    success('Services started successfully');
    
    // Import health checker dynamically
    const { waitForServices } = await import('./health-checker.js');
    
    // Wait for services to be ready
    info('Waiting for services to become healthy...');
    const healthStatus = await waitForServices(projectDir, domain, useHttps);
    
    if (healthStatus.overall) {
      success('🎉 All services are healthy and ready!');
      
      // Show welcome message
      const protocol = useHttps ? 'https' : 'http';
      console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
      console.log(chalk.bold('  🚀 Your PixelStack Lite is ready!'));
      console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
      console.log();
      console.log(chalk.bold('  📍 Access URLs:'));
      console.log(chalk.white(`     Website: ${protocol}://${domain}`));
      console.log(chalk.white(`     Admin Panel: ${protocol}://${domain}/admin`));
      console.log(chalk.white(`     Dashboard: ${protocol}://${domain}/dashboard`));
      console.log(chalk.white(`     API: ${protocol}://${domain}/api`));
      console.log();
      
      // Check if first-time setup was done
      const { checkFirstTimeSetup, verifyAdminUserExists } = await import('./health-checker.js');
      const setupComplete = checkFirstTimeSetup(projectDir);
      
      if (setupComplete) {
        console.log(chalk.bold('  👤 Admin User:'));
        console.log(chalk.white('     First admin user was created during setup'));
        console.log(chalk.white('     Check .admin-credentials.json for credentials'));
      } else {
        console.log(chalk.yellow('  ⚠️  First-time Setup:'));
        console.log(chalk.white('     Visit the website to create your first admin user'));
        console.log(chalk.white(`     Go to: ${protocol}://${domain}`));
      }
      
      console.log();
      console.log(chalk.bold('  🛠️  Management Commands:'));
      console.log(chalk.white('     pixelstart status    # Check service status'));
      console.log(chalk.white('     pixelstart logs      # View logs'));
      console.log(chalk.white('     pixelstart restart   # Restart services'));
      console.log(chalk.white('     pixelstart ssl       # Configure SSL'));
      console.log();
      console.log(chalk.green('  ✅ Installation complete!'));
      
    } else {
      warn('Some services are not healthy. System may be partially functional.');
      console.log(chalk.white('  Check logs: pixelstart logs'));
      console.log(chalk.white('  Restart services: pixelstart restart'));
    }
    
    return healthStatus.overall;
  } catch (err) {
    error(`Failed to start services: ${err}`);
    return false;
  }
}

export async function stopServices(projectDir: string): Promise<boolean> {
  const composeFile = path.join(projectDir, 'docker-compose.yml');
  
  if (!fs.existsSync(composeFile)) {
    error('docker-compose.yml not found');
    return false;
  }

  info('Stopping PixelStack services...');
  
  try {
    execSync(`docker compose -f ${composeFile} down`, { 
      stdio: 'inherit',
      cwd: projectDir 
    });
    
    success('Services stopped successfully');
    return true;
  } catch (err) {
    error(`Failed to stop services: ${err}`);
    return false;
  }
}

export async function showServiceStatus(projectDir: string): Promise<void> {
  const composeFile = path.join(projectDir, 'docker-compose.yml');
  
  if (!fs.existsSync(composeFile)) {
    error('docker-compose.yml not found');
    return;
  }

  info('Service status:');
  
  try {
    execSync(`docker compose -f ${composeFile} ps`, { 
      stdio: 'inherit',
      cwd: projectDir 
    });
  } catch (err) {
    error(`Failed to get service status: ${err}`);
  }
}

export async function showServiceLogs(projectDir: string, service?: string): Promise<void> {
  const composeFile = path.join(projectDir, 'docker-compose.yml');
  
  if (!fs.existsSync(composeFile)) {
    error('docker-compose.yml not found');
    return;
  }

  info(`Showing logs${service ? ` for ${service}` : ''}...`);
  
  try {
    const command = service 
      ? `docker compose -f ${composeFile} logs -f ${service}`
      : `docker compose -f ${composeFile} logs -f`;
    
    // Use spawn for continuous log streaming
    const logProcess = spawn('sh', ['-c', command], {
      stdio: 'inherit',
      cwd: projectDir
    });
    
    // Handle exit
    logProcess.on('close', (code) => {
      if (code !== 0) {
        warn(`Logs exited with code ${code}`);
      }
    });
    
    // Handle Ctrl+C
    process.on('SIGINT', () => {
      logProcess.kill('SIGINT');
    });
    
  } catch (err) {
    error(`Failed to show logs: ${err}`);
  }
}

export async function restartServices(projectDir: string, service?: string): Promise<boolean> {
  const composeFile = path.join(projectDir, 'docker-compose.yml');
  
  if (!fs.existsSync(composeFile)) {
    error('docker-compose.yml not found');
    return false;
  }

  info(`Restarting${service ? ` ${service}` : ' all services'}...`);
  
  try {
    const command = service 
      ? `docker compose -f ${composeFile} restart ${service}`
      : `docker compose -f ${composeFile} restart`;
    
    execSync(command, { 
      stdio: 'inherit',
      cwd: projectDir 
    });
    
    success('Services restarted successfully');
    
    // Show status after restart
    setTimeout(() => {
      showServiceStatus(projectDir);
    }, 2000);
    
    return true;
  } catch (err) {
    error(`Failed to restart services: ${err}`);
    return false;
  }
}

export async function resetDatabase(projectDir: string): Promise<boolean> {
  const composeFile = path.join(projectDir, 'docker-compose.yml');
  
  if (!fs.existsSync(composeFile)) {
    error('docker-compose.yml not found');
    return false;
  }

  warn('⚠️  This will DELETE ALL DATA in the database!');
  info('Are you sure you want to reset the database?');
  
  // Simple confirmation (in a real CLI, we'd use inquirer)
  console.log(chalk.yellow('Type "YES" to confirm:'));
  
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question('> ', (answer) => {
      rl.close();
      
      if (answer.trim() !== 'YES') {
        info('Database reset cancelled');
        resolve(false);
        return;
      }

      try {
        info('Stopping services...');
        execSync(`docker compose -f ${composeFile} down`, { 
          stdio: 'inherit',
          cwd: projectDir 
        });
        
        info('Removing database volumes...');
        execSync(`docker volume rm ${projectDir}_postgres_data ${projectDir}_redis_data`, { 
          stdio: 'inherit',
          cwd: projectDir 
        });
        
        info('Starting services...');
        execSync(`docker compose -f ${composeFile} up -d`, { 
          stdio: 'inherit',
          cwd: projectDir 
        });
        
        success('Database reset completed');
        resolve(true);
      } catch (err) {
        error(`Failed to reset database: ${err}`);
        resolve(false);
      }
    });
  });
}