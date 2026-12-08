import fs from 'fs';
import path from 'path';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { execSync } from 'child_process';
import { info, success, error } from './ui.js';

export interface DomainConfig {
  domain: string;
  useHttps: boolean;
  generateCert: boolean;
  customHosts: boolean;
}

export async function configureDomain(projectDir: string): Promise<DomainConfig> {
  const config = await inquirer.prompt<DomainConfig>([
    {
      type: 'input',
      name: 'domain',
      message: chalk.white('Domain for local development (e.g., pixelstack.test):'),
      default: 'pixelstack.test',
      validate: (input: string) => {
        if (!/^[a-zA-Z0-9.-]+$/.test(input)) return 'Invalid domain format';
        return true;
      },
    },
    {
      type: 'confirm',
      name: 'useHttps',
      message: chalk.white('Enable HTTPS with self-signed certificate?'),
      default: false,
    },
    {
      type: 'confirm',
      name: 'generateCert',
      message: chalk.white('Generate self-signed SSL certificate?'),
      default: true,
      when: (answers) => answers.useHttps,
    },
    {
      type: 'confirm',
      name: 'customHosts',
      message: chalk.white('Add domain to /etc/hosts (requires sudo)?'),
      default: true,
    },
  ]);

  // Update .env file with domain
  const envPath = path.join(projectDir, '.env');
  let envContent = '';
  
  if (fs.existsSync(envPath)) {
    envContent = fs.readFileSync(envPath, 'utf8');
  }

  // Remove any existing domain settings
  envContent = envContent.replace(/DOMAIN=.*\n/g, '');
  envContent = envContent.replace(/BASE_URL=.*\n/g, '');
  envContent = envContent.replace(/FRONTEND_URL=.*\n/g, '');
  envContent = envContent.replace(/STRAPI_URL=.*\n/g, '');

  // Add new domain settings
  const protocol = config.useHttps ? 'https' : 'http';
  const baseUrl = `${protocol}://${config.domain}`;
  
  envContent += `DOMAIN=${config.domain}\n`;
  envContent += `BASE_URL=${baseUrl}\n`;
  envContent += `FRONTEND_URL=${baseUrl}\n`;
  envContent += `STRAPI_URL=${baseUrl}/api\n`;
  envContent += `USE_HTTPS=${config.useHttps}\n`;

  fs.writeFileSync(envPath, envContent);
  success('Updated .env with domain configuration');

  // Add to /etc/hosts if requested
  if (config.customHosts) {
    try {
      addToHosts(config.domain);
    } catch (err) {
      error(`Failed to add to /etc/hosts: ${err}`);
      info('You may need to add it manually');
    }
  }

  // Generate SSL certificate if requested
  if (config.useHttps && config.generateCert) {
    generateSelfSignedCert(projectDir, config.domain);
  }

  return config;
}

function addToHosts(domain: string): void {
  const hostsEntry = `127.0.0.1 ${domain}\n`;
  const hostsFile = '/etc/hosts';
  
  // Check if already exists
  const currentHosts = fs.readFileSync(hostsFile, 'utf8');
  if (currentHosts.includes(domain)) {
    info(`Domain ${domain} already exists in /etc/hosts`);
    return;
  }

  try {
    // Try to write with sudo
    execSync(`echo "${hostsEntry}" | sudo tee -a ${hostsFile} > /dev/null`);
    success(`Added ${domain} to /etc/hosts`);
  } catch (err) {
    // Fallback: write to user's local hosts file
    const userHosts = path.join(process.env.HOME || '.', '.pixelstack-hosts');
    fs.appendFileSync(userHosts, hostsEntry);
    info(`Added ${domain} to ${userHosts} (requires manual setup)`);
  }
}

function generateSelfSignedCert(projectDir: string, domain: string): void {
  const certsDir = path.join(projectDir, 'certs');
  fs.mkdirSync(certsDir, { recursive: true });

  const keyPath = path.join(certsDir, `${domain}.key`);
  const certPath = path.join(certsDir, `${domain}.crt`);

  info('Generating self-signed SSL certificate...');

  try {
    // Generate private key
    execSync(`openssl genrsa -out ${keyPath} 2048`);
    
    // Generate CSR
    const csrConfig = path.join(certsDir, 'csr.conf');
    fs.writeFileSync(csrConfig, `
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn

[dn]
C = IR
ST = Tehran
L = Tehran
O = PixelStack
OU = Development
CN = ${domain}
emailAddress = admin@${domain}
    `.trim());

    // Generate certificate
    execSync(`openssl req -new -key ${keyPath} -out ${certPath} -config ${csrConfig} -x509 -days 3650`);
    
    success(`SSL certificate generated in ${certsDir}`);
    info(`Key: ${keyPath}`);
    info(`Cert: ${certPath}`);
    
    // Clean up
    fs.unlinkSync(csrConfig);
  } catch (err) {
    error(`Failed to generate SSL certificate: ${err}`);
    info('You can generate it manually or use HTTP');
  }
}