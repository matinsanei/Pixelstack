#!/usr/bin/env node

import chalk from 'chalk';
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
  } else if (command === 'up' || command === 'down' || command === 'status' || command === 'logs') {
    section('Service Management');
    info(`Command "${command}" will be available after project initialization.`);
    console.log('');
  } else if (command === 'pull') {
    await retryPull();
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

  ${chalk.gray('Options:')}
    -h, --help      Show help
    -v, --version   Show version

  ${chalk.gray('Examples:')}
    pixelstart              Launch interactive installer
    pixelstart init         Create a new project
    pixelstart pull         Pull Docker image
    pixelstart up           Start services
  `);
}

process.on('unhandledRejection', (err) => {
  console.error('');
  error(`Unexpected error: ${err}`);
  process.exit(1);
});

main();
