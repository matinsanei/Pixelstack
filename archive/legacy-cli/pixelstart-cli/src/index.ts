#!/usr/bin/env node

import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import { showLogo } from './modules/logo.js';
import { banner, section, success, error, info, divider } from './modules/ui.js';
import { checkRequirements } from './modules/requirements.js';
import { showNDA } from './modules/nda.js';
import { initProject } from './modules/init.js';

const VERSION = '1.3.0';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];

  if (command === '--help' || command === '-h') {
    printHelp();
    return;
  }
  if (command === '--version' || command === '-v') {
    console.log(`pixelstart v${VERSION}`);
    return;
  }

  showLogo();
  banner();

  const reqsOk = await checkRequirements();
  if (!reqsOk) {
    process.exit(1);
  }

  const ndaOk = await showNDA();
  if (!ndaOk) {
    process.exit(0);
  }

  if (!command || command === 'init') {
    await initProject();
  } else if (command === 'up' || command === 'down' || command === 'status' || command === 'logs' || command === 'restart' || command === 'reset') {
    await handleServiceCommand(command);
  } else if (command === 'pull') {
    await retryPull();
  } else if (command === 'proxy') {
    await handleProxyCommand();
  } else if (command === 'ssl') {
    await handleSSLCommand();
  } else {
    error(`Unknown command: ${command}`);
    info('Run `pixelstart --help` for usage.');
    process.exit(1);
  }
}

async function retryPull(): Promise<void> {
  section('Pull Docker Image');

  const inquirer = await import('inquirer');
  const { validateLicense, exchangeDownloadToken, buildDockerCommands } = await import('./modules/license.js');

  const { key } = await inquirer.default.prompt([
    {
      type: 'input',
      name: 'key',
      message: chalk.white('License key:'),
      validate: (input: string) => input.trim().length > 0 || 'License key is required',
    },
  ]);

  console.log('');
  info('Validating license...');

  const licenseResult = await validateLicense(key.trim(), 'latest');
  if (!licenseResult) return;

  success('License validated!');
  console.log('');

  info('Generating download token...');
  const downloadResult = await exchangeDownloadToken(licenseResult.downloadToken);
  if (!downloadResult) return;

  console.log('');
  info('Pulling Docker image...');

  const { execSync } = await import('child_process');
  try {
    const { login, pull } = buildDockerCommands(downloadResult);
    execSync(login, { stdio: 'inherit' });
    execSync(pull, { stdio: 'inherit' });
    console.log('');
    success(`Docker image ${chalk.bold(downloadResult.image)} pulled successfully!`);
  } catch {
    error('Docker pull failed. You can retry manually:');
    console.log('');
    const { login, pull } = buildDockerCommands(downloadResult);
    console.log(chalk.white(`  ${login}`));
    console.log(chalk.white(`  ${pull}`));
  }
}

function printHelp(): void {
  console.log(`
  ${chalk.hex('#7C3AED').bold('pixelstart')} v${VERSION}

  ${chalk.gray('Usage:')}
    pixelstart [command]

  ${chalk.gray('Commands:')}
    init        Scaffold a new PixelStack Lite project
    pull        Pull Docker image with license key
    up          Start all services
    down        Stop all services
    status      Show service status
    logs        Stream service logs
    restart     Restart services (or specific service)
    reset       Reset database (deletes all data!)
    proxy       Manage Xray proxy for mobile testing
    ssl         Configure SSL/TLS (HTTPS)

  ${chalk.gray('Proxy Subcommands:')}
    pixelstart proxy start    Start proxy
    pixelstart proxy stop     Stop proxy
    pixelstart proxy restart  Restart proxy
    pixelstart proxy status   Show proxy status
    pixelstart proxy link     Get connection link

  ${chalk.gray('SSL Subcommands:')}
    pixelstart ssl            Configure SSL
    pixelstart ssl status     Show SSL status

  ${chalk.gray('Options:')}
    -h, --help      Show help
    -v, --version   Show version

  ${chalk.gray('Examples:')}
    pixelstart              Launch interactive installer
    pixelstart init         Create a new project
    pixelstart pull         Pull Docker image
    pixelstart up           Start services
    pixelstart proxy start  Start mobile proxy
  `);
}

process.on('unhandledRejection', (err) => {
  console.error('');
  error(`Unexpected error: ${err}`);
  process.exit(1);
});

main();


async function handleProxyCommand(): Promise<void> {
  const args = process.argv.slice(3);
  const subCommand = args[0] || 'help';
  
  // Find project directory
  const projectDir = process.cwd();
  const envPath = path.join(projectDir, '.env');
  
  if (!fs.existsSync(envPath)) {
    error('Not in a PixelStack project directory. Run `pixelstart init` first.');
    process.exit(1);
  }
  
  // Read domain from .env
  const envContent = fs.readFileSync(envPath, 'utf8');
  const domainMatch = envContent.match(/DOMAIN=([^\n]+)/);
  const domain = domainMatch ? domainMatch[1] : 'pixelstack.test';
  
  // Import dynamically to avoid circular dependency
  const { xrayCommand } = await import('./modules/xray-proxy.js');
  
  try {
    await xrayCommand(projectDir, domain, subCommand);
  } catch (err) {
    error(`Proxy command failed: ${err}`);
  }
}


async function handleServiceCommand(command: string): Promise<void> {
  const args = process.argv.slice(3);
  const serviceName = args[0];
  
  // Find project directory
  const projectDir = process.cwd();
  const envPath = path.join(projectDir, '.env');
  
  if (!fs.existsSync(envPath)) {
    error('Not in a PixelStack project directory. Run `pixelstart init` first.');
    process.exit(1);
  }
  
  // Import dynamically
  const { 
    startServices, 
    stopServices, 
    showServiceStatus, 
    showServiceLogs,
    restartServices,
    resetDatabase 
  } = await import('./modules/service-manager.js');
  
  try {
    switch (command) {
      case 'up':
        await startServices(projectDir);
        break;
      case 'down':
        await stopServices(projectDir);
        break;
      case 'status':
        await showServiceStatus(projectDir);
        break;
      case 'logs':
        await showServiceLogs(projectDir, serviceName);
        break;
      case 'restart':
        await restartServices(projectDir, serviceName);
        break;
      case 'reset':
        await resetDatabase(projectDir);
        break;
      default:
        error(`Unknown service command: ${command}`);
    }
  } catch (err) {
    error(`Service command failed: ${err}`);
  }
}


async function handleSSLCommand(): Promise<void> {
  const args = process.argv.slice(3);
  const subCommand = args[0] || 'manage';
  
  // Find project directory
  const projectDir = process.cwd();
  const envPath = path.join(projectDir, '.env');
  
  if (!fs.existsSync(envPath)) {
    error('Not in a PixelStack project directory. Run `pixelstart init` first.');
    process.exit(1);
  }
  
  // Import dynamically
  const { manageSSL, getSSLStatus } = await import('./modules/ssl-manager.js');
  
  try {
    if (subCommand === 'status') {
      getSSLStatus(projectDir);
    } else if (subCommand === 'manage' || !subCommand) {
      await manageSSL(projectDir);
    } else {
      error(`Unknown SSL subcommand: ${subCommand}`);
      console.log(chalk.white('Available subcommands:'));
      console.log(chalk.white('  pixelstart ssl           # Configure SSL'));
      console.log(chalk.white('  pixelstart ssl status    # Show SSL status'));
    }
  } catch (err) {
    error(`SSL command failed: ${err}`);
  }
}