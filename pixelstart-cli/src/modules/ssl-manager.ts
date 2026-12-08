import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { info, success, error, warn } from './ui.js';

export interface SSLOptions {
  enable: boolean;
  generateCert: boolean;
  certPath?: string;
  keyPath?: string;
  domain: string;
}

export async function manageSSL(projectDir: string): Promise<SSLOptions> {
  const envPath = path.join(projectDir, '.env');
  if (!fs.existsSync(envPath)) {
    error('.env file not found');
    process.exit(1);
  }

  const envContent = fs.readFileSync(envPath, 'utf8');
  const domainMatch = envContent.match(/DOMAIN=([^\n]+)/);
  const currentDomain = domainMatch ? domainMatch[1].trim() : 'pixelstack.test';
  
  const currentUseHttps = envContent.includes('USE_HTTPS=true');

  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold('  SSL/TLS Configuration Manager'));
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();
  console.log(chalk.gray(`  Current domain: ${currentDomain}`));
  console.log(chalk.gray(`  HTTPS enabled: ${currentUseHttps ? 'Yes' : 'No'}`));
  console.log();

  const answers = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'enable',
      message: chalk.white('Enable HTTPS?'),
      default: currentUseHttps,
    },
    {
      type: 'list',
      name: 'certSource',
      message: chalk.white('SSL Certificate source:'),
      choices: [
        { name: 'Generate self-signed certificate', value: 'generate' },
        { name: 'Use existing certificate files', value: 'existing' },
        { name: 'Use Let\'s Encrypt (requires public domain)', value: 'letsencrypt' },
      ],
      when: (answers) => answers.enable,
    },
    {
      type: 'input',
      name: 'certPath',
      message: chalk.white('Path to certificate file (.crt):'),
      when: (answers) => answers.enable && answers.certSource === 'existing',
      validate: (input: string) => {
        if (!fs.existsSync(input)) return 'Certificate file not found';
        if (!input.endsWith('.crt') && !input.endsWith('.pem')) return 'File must be .crt or .pem';
        return true;
      },
    },
    {
      type: 'input',
      name: 'keyPath',
      message: chalk.white('Path to private key file (.key):'),
      when: (answers) => answers.enable && answers.certSource === 'existing',
      validate: (input: string) => {
        if (!fs.existsSync(input)) return 'Private key file not found';
        if (!input.endsWith('.key') && !input.endsWith('.pem')) return 'File must be .key or .pem';
        return true;
      },
    },
    {
      type: 'input',
      name: 'email',
      message: chalk.white('Email for Let\'s Encrypt:'),
      when: (answers) => answers.enable && answers.certSource === 'letsencrypt',
      validate: (input: string) => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)) return 'Invalid email format';
        return true;
      },
    },
  ]);

  const options: SSLOptions = {
    enable: answers.enable,
    generateCert: answers.certSource === 'generate',
    domain: currentDomain,
  };

  if (answers.certSource === 'existing') {
    options.certPath = answers.certPath;
    options.keyPath = answers.keyPath;
  }

  // Update .env
  let newEnvContent = envContent.replace(/USE_HTTPS=.*\n/, `USE_HTTPS=${answers.enable}\n`);
  
  if (answers.enable) {
    const baseUrl = `https://${currentDomain}`;
    newEnvContent = newEnvContent.replace(/BASE_URL=.*\n/, `BASE_URL=${baseUrl}\n`);
    newEnvContent = newEnvContent.replace(/FRONTEND_URL=.*\n/, `FRONTEND_URL=${baseUrl}\n`);
    newEnvContent = newEnvContent.replace(/STRAPI_URL=.*\n/, `STRAPI_URL=${baseUrl}/cms\n`);
    
    if (answers.certSource === 'letsencrypt') {
      newEnvContent += `LETSENCRYPT_EMAIL=${answers.email}\n`;
    }
  } else {
    const baseUrl = `http://${currentDomain}`;
    newEnvContent = newEnvContent.replace(/BASE_URL=.*\n/, `BASE_URL=${baseUrl}\n`);
    newEnvContent = newEnvContent.replace(/FRONTEND_URL=.*\n/, `FRONTEND_URL=${baseUrl}\n`);
    newEnvContent = newEnvContent.replace(/STRAPI_URL=.*\n/, `STRAPI_URL=${baseUrl}/cms\n`);
  }

  fs.writeFileSync(envPath, newEnvContent);
  success('Updated .env file');

  // Handle certificate generation or copying
  if (answers.enable) {
    await handleCertificates(projectDir, options, answers);
  }

  // Update Traefik config
  updateTraefikConfig(projectDir, options);

  console.log();
  success('SSL configuration updated successfully!');
  
  if (answers.enable) {
    console.log(chalk.yellow(`  ⚠️  Next steps:`));
    console.log(chalk.white(`    1. Restart services: pixelstart restart`));
    
    if (answers.certSource === 'generate') {
      console.log(chalk.white(`    2. Browser will show security warning for self-signed certificate`));
      console.log(chalk.white(`    3. You can accept the certificate or import it to your trust store`));
    } else if (answers.certSource === 'letsencrypt') {
      console.log(chalk.white(`    2. Ensure ${currentDomain} points to your server's public IP`));
      console.log(chalk.white(`    3. Port 443 must be accessible from the internet`));
    }
  } else {
    console.log(chalk.yellow(`  ⚠️  Services will use HTTP only`));
    console.log(chalk.white(`    Restart services: pixelstart restart`));
  }

  return options;
}

async function handleCertificates(projectDir: string, options: SSLOptions, answers: any): Promise<void> {
  const certsDir = path.join(projectDir, 'certs');
  fs.mkdirSync(certsDir, { recursive: true });

  const certPath = path.join(certsDir, `${options.domain}.crt`);
  const keyPath = path.join(certsDir, `${options.domain}.key`);

  if (answers.certSource === 'generate') {
    info('Generating self-signed SSL certificate...');
    generateSelfSignedCert(options.domain, certPath, keyPath);
  } else if (answers.certSource === 'existing') {
    info('Copying existing certificate files...');
    fs.copyFileSync(answers.certPath, certPath);
    fs.copyFileSync(answers.keyPath, keyPath);
    success('Certificate files copied');
  } else if (answers.certSource === 'letsencrypt') {
    warn('Let\'s Encrypt requires public domain and port 443 access');
    info('You need to set up Let\'s Encrypt manually or use DNS challenge');
    info('See: https://doc.traefik.io/traefik/https/acme/');
  }

  // Set proper permissions
  if (fs.existsSync(keyPath)) {
    fs.chmodSync(keyPath, 0o600);
  }
}

function generateSelfSignedCert(domain: string, certPath: string, keyPath: string): void {
  try {
    // Generate private key
    execSync(`openssl genrsa -out "${keyPath}" 2048`);
    
    // Generate CSR config
    const csrConfig = `
[req]
default_bits = 2048
prompt = no
default_md = sha256
distinguished_name = dn
x509_extensions = v3_req

[dn]
C = IR
ST = Tehran
L = Tehran
O = PixelStack
OU = Development
CN = ${domain}
emailAddress = admin@${domain}

[v3_req]
subjectAltName = @alt_names

[alt_names]
DNS.1 = ${domain}
DNS.2 = *.${domain}
DNS.3 = localhost
IP.1 = 127.0.0.1
    `.trim();

    const csrConfigPath = `${keyPath}.conf`;
    fs.writeFileSync(csrConfigPath, csrConfig);
    
    // Generate certificate
    execSync(`openssl req -new -x509 -key "${keyPath}" -out "${certPath}" -days 3650 -config "${csrConfigPath}" -extensions v3_req`);
    
    // Clean up
    fs.unlinkSync(csrConfigPath);
    
    success(`Self-signed certificate generated for ${domain}`);
    info(`  Certificate: ${certPath}`);
    info(`  Private key: ${keyPath}`);
  } catch (err) {
    error(`Failed to generate certificate: ${err}`);
    warn('You may need to install OpenSSL or generate certificate manually');
  }
}

function updateTraefikConfig(projectDir: string, options: SSLOptions): void {
  const traefikConfigPath = path.join(projectDir, 'config', 'traefik', 'traefik.yml');
  const dynamicConfigPath = path.join(projectDir, 'config', 'traefik', 'dynamic.yml');
  
  if (!fs.existsSync(traefikConfigPath) || !fs.existsSync(dynamicConfigPath)) {
    warn('Traefik config files not found, they will be regenerated on next start');
    return;
  }

  // Update traefik.yml
  let traefikConfig = fs.readFileSync(traefikConfigPath, 'utf8');
  
  if (options.enable) {
    // Ensure websecure entrypoint exists
    if (!traefikConfig.includes('websecure:')) {
      traefikConfig = traefikConfig.replace(
        /entryPoints:\s*\n\s*web:\s*\n\s*address:\s*":80"/,
        `entryPoints:\n  web:\n    address: ":80"\n    http:\n      redirections:\n        entryPoint:\n          to: websecure\n          scheme: https\n  websecure:\n    address: ":443"`
      );
    }
  } else {
    // Remove websecure and redirects
    traefikConfig = traefikConfig.replace(/\s+websecure:\s*\n\s*address:\s*":443"\s*\n/, '\n');
    traefikConfig = traefikConfig.replace(/\s+http:\s*\n\s*redirections:\s*\n\s*entryPoint:\s*\n\s*to:\s*websecure\s*\n\s*scheme:\s*https\s*\n/, '');
  }
  
  fs.writeFileSync(traefikConfigPath, traefikConfig);
  
  // Update dynamic.yml
  let dynamicConfig = fs.readFileSync(dynamicConfigPath, 'utf8');
  
  if (options.enable) {
    // Add or update TLS section
    const tlsSection = `tls:
  certificates:
    - certFile: /etc/traefik/certs/${options.domain}.crt
      keyFile: /etc/traefik/certs/${options.domain}.key
  stores:
    default:
      defaultCertificate:
        certFile: /etc/traefik/certs/${options.domain}.crt
        keyFile: /etc/traefik/certs/${options.domain}.key
`;
    
    if (dynamicConfig.includes('tls:')) {
      // Replace existing TLS config
      dynamicConfig = dynamicConfig.replace(
        /tls:\s*\n(\s+.*\n)*/,
        tlsSection
      );
    } else {
      // Add TLS section at the beginning
      dynamicConfig = tlsSection + '\n' + dynamicConfig;
    }
    
    // Update entrypoints in routers
    dynamicConfig = dynamicConfig.replace(/entryPoints:\s*\n\s*- web\b/g, 'entryPoints:\n  - websecure');
    dynamicConfig = dynamicConfig.replace(/tls:\s*\{\}/g, 'tls: {}');
  } else {
    // Remove TLS section
    dynamicConfig = dynamicConfig.replace(/tls:\s*\n(\s+.*\n)*/, '');
    
    // Update entrypoints in routers
    dynamicConfig = dynamicConfig.replace(/entryPoints:\s*\n\s*- websecure\b/g, 'entryPoints:\n  - web');
    dynamicConfig = dynamicConfig.replace(/tls:\s*\{\}\s*\n/g, '');
  }
  
  fs.writeFileSync(dynamicConfigPath, dynamicConfig);
  info('Updated Traefik configuration');
}

export function getSSLStatus(projectDir: string): void {
  const envPath = path.join(projectDir, '.env');
  if (!fs.existsSync(envPath)) {
    error('.env file not found');
    return;
  }

  const envContent = fs.readFileSync(envPath, 'utf8');
  const domainMatch = envContent.match(/DOMAIN=([^\n]+)/);
  const httpsMatch = envContent.match(/USE_HTTPS=([^\n]+)/);
  
  const domain = domainMatch ? domainMatch[1].trim() : 'Not set';
  const httpsEnabled = httpsMatch ? httpsMatch[1].trim() === 'true' : false;
  
  const certsDir = path.join(projectDir, 'certs');
  const certExists = fs.existsSync(path.join(certsDir, `${domain}.crt`));
  const keyExists = fs.existsSync(path.join(certsDir, `${domain}.key`));

  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold('  SSL/TLS Status'));
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();
  console.log(chalk.gray(`  Domain: ${domain}`));
  console.log(chalk.gray(`  HTTPS enabled: ${httpsEnabled ? chalk.green('Yes') : chalk.yellow('No')}`));
  console.log();
  
  if (httpsEnabled) {
    console.log(chalk.gray('  Certificate files:'));
    console.log(chalk.gray(`    Certificate: ${certExists ? chalk.green('✓ Found') : chalk.red('✗ Missing')}`));
    console.log(chalk.gray(`    Private key: ${keyExists ? chalk.green('✓ Found') : chalk.red('✗ Missing')}`));
    console.log();
    
    if (certExists && keyExists) {
      try {
        const certInfo = execSync(`openssl x509 -in "${path.join(certsDir, `${domain}.crt`)}" -text -noout | grep -E "Subject:|Not After:"`, { encoding: 'utf8' });
        console.log(chalk.gray('  Certificate info:'));
        console.log(chalk.gray(certInfo.trim().replace(/\n/g, '\n    ')));
      } catch {
        console.log(chalk.gray('  Certificate info: Could not read'));
      }
    }
  }
  
  console.log();
  console.log(chalk.yellow('  Commands:'));
  console.log(chalk.white('    pixelstart ssl           # Configure SSL'));
  console.log(chalk.white('    pixelstart ssl status    # Show status (this command)'));
  console.log(chalk.white('    pixelstart restart       # Apply changes'));
}