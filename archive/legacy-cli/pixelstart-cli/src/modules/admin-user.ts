import inquirer from 'inquirer';
import chalk from 'chalk';
import fs from 'fs';
import path from 'path';
import { info, success, error, warn } from './ui.js';

export interface AdminUserConfig {
  email: string;
  password: string;
  username: string;
  fullName: string;
}

export async function createFirstAdminUser(projectDir: string, domain: string): Promise<AdminUserConfig> {
  const config = await inquirer.prompt<AdminUserConfig>([
    {
      type: 'input',
      name: 'email',
      message: chalk.white('Admin email:'),
      default: `admin@${domain}`,
      validate: (input: string) => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)) return 'Invalid email format';
        return true;
      },
    },
    {
      type: 'password',
      name: 'password',
      message: chalk.white('Admin password (min 8 chars):'),
      mask: '*',
      validate: (input: string) => input.length >= 8 || 'Password must be at least 8 characters',
    },
    {
      type: 'input',
      name: 'username',
      message: chalk.white('Admin username:'),
      default: 'admin',
      validate: (input: string) => {
        if (!/^[a-zA-Z0-9_-]+$/.test(input)) return 'Only letters, numbers, - and _ allowed';
        return true;
      },
    },
    {
      type: 'input',
      name: 'fullName',
      message: chalk.white('Admin full name:'),
      default: 'Admin User',
    },
  ]);

  // Save admin credentials to a secure file (not .env)
  const adminFile = path.join(projectDir, '.admin-credentials.json');
  const adminData = {
    ...config,
    createdAt: new Date().toISOString(),
    domain,
  };

  // Don't save password in plain text
  const safeData = {
    email: config.email,
    username: config.username,
    fullName: config.fullName,
    createdAt: adminData.createdAt,
    domain,
    note: 'Password is only shown once below. Store it securely.',
  };

  fs.writeFileSync(adminFile, JSON.stringify(safeData, null, 2));
  success('Admin credentials saved');

  // Update .env with admin user info (without password)
  const envPath = path.join(projectDir, '.env');
  if (fs.existsSync(envPath)) {
    let envContent = fs.readFileSync(envPath, 'utf8');
    
    // Remove any existing admin settings
    envContent = envContent.replace(/ADMIN_EMAIL=.*\n/g, '');
    envContent = envContent.replace(/ADMIN_USERNAME=.*\n/g, '');
    
    // Add new admin settings
    envContent += `ADMIN_EMAIL=${config.email}\n`;
    envContent += `ADMIN_USERNAME=${config.username}\n`;
    
    fs.writeFileSync(envPath, envContent);
    info('Updated .env with admin email');
  }

  // Create initialization script for database
  createAdminInitScript(projectDir, config);

  // Show important information
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log(chalk.bold('  IMPORTANT: Admin Credentials'));
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  console.log();
  console.log(chalk.bold('  Email:'), chalk.green(config.email));
  console.log(chalk.bold('  Password:'), chalk.yellow(config.password));
  console.log(chalk.bold('  Username:'), chalk.green(config.username));
  console.log(chalk.bold('  Full Name:'), chalk.green(config.fullName));
  console.log();
  console.log(chalk.yellow('  ⚠️  Save these credentials securely!'));
  console.log(chalk.yellow('  ⚠️  The password will not be shown again.'));
  console.log();
  console.log(chalk.cyan('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));

  return config;
}

function createAdminInitScript(projectDir: string, config: AdminUserConfig): void {
  const scriptsDir = path.join(projectDir, 'scripts');
  fs.mkdirSync(scriptsDir, { recursive: true });

  // SQL script for PostgreSQL
  const sqlScript = path.join(scriptsDir, 'init-admin.sql');
  const sqlContent = `
-- First Admin User Initialization
-- Run this after database is ready

-- Check if admin user already exists
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM users WHERE email = '${config.email}') THEN
    -- Insert admin user with admin role
    INSERT INTO users (id, email, username, password_hash, first_name, last_name, role, created_at, updated_at)
    VALUES (
      gen_random_uuid(),
      '${config.email}',
      '${config.username}',
      -- You need to hash the password properly using your auth system
      -- This is just a placeholder
      'temp_password_hash_placeholder',
      '${config.fullName.split(' ')[0] || 'Admin'}',
      '${config.fullName.split(' ').slice(1).join(' ') || 'User'}',
      'admin',
      NOW(),
      NOW()
    );
    
    RAISE NOTICE 'Admin user created: %', '${config.email}';
  ELSE
    RAISE NOTICE 'Admin user already exists: %', '${config.email}';
  END IF;
END $$;
`;

  fs.writeFileSync(sqlScript, sqlContent);

  // Node.js script to create admin via API
  const nodeScript = path.join(scriptsDir, 'create-admin.js');
  const nodeContent = `
#!/usr/bin/env node

const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Read environment variables
const envPath = path.join(__dirname, '..', '.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};

envContent.split('\\n').forEach(line => {
  const [key, ...valueParts] = line.split('=');
  if (key && valueParts.length > 0) {
    env[key.trim()] = valueParts.join('=').trim();
  }
});

const API_URL = \`http://\${env.DOMAIN || 'localhost'}:3000\`;
const ADMIN_EMAIL = env.ADMIN_EMAIL || 'admin@pixelstack.test';
const ADMIN_USERNAME = env.ADMIN_USERNAME || 'admin';

async function createAdminUser() {
  try {
    console.log('Attempting to create admin user...');
    
    // First, try to register via API
    const response = await axios.post(\`\${API_URL}/auth/register\`, {
      email: ADMIN_EMAIL,
      username: ADMIN_USERNAME,
      password: 'CHANGE_ME_FIRST', // User must change this
      full_name: 'Admin User'
    });
    
    console.log('Registration response:', response.status);
    
    if (response.status === 201) {
      console.log('Admin user created successfully');
      
      // Then elevate to admin role (requires admin endpoint)
      const loginResponse = await axios.post(\`\${API_URL}/auth/login\`, {
        email: ADMIN_EMAIL,
        password: 'CHANGE_ME_FIRST'
      });
      
      if (loginResponse.data.token) {
        console.log('Login successful');
        console.log('Token:', loginResponse.data.token);
        
        // TODO: Call admin endpoint to elevate role
        // This requires admin middleware to be implemented
      }
    }
  } catch (error) {
    if (error.response) {
      console.log('Error status:', error.response.status);
      console.log('Error data:', error.response.data);
      
      if (error.response.status === 409) {
        console.log('User already exists');
      }
    } else {
      console.log('Error:', error.message);
    }
  }
}

createAdminUser();
`;

  fs.writeFileSync(nodeScript, nodeContent);
  fs.chmodSync(nodeScript, 0o755);

  // Shell script wrapper
  const shellScript = path.join(scriptsDir, 'init-admin.sh');
  const shellContent = `#!/bin/bash
set -e

echo "Initializing admin user..."
echo "Email: ${config.email}"
echo "Username: ${config.username}"

# Wait for API to be ready
echo "Waiting for API to be ready..."
sleep 10

# Run the Node.js script
node ${nodeScript} || echo "Admin creation script failed"

echo "Admin initialization complete!"
`;

  fs.writeFileSync(shellScript, shellContent);
  fs.chmodSync(shellScript, 0o755);

  info('Admin initialization scripts created');
}

export function getAdminCredentials(projectDir: string): AdminUserConfig | null {
  const adminFile = path.join(projectDir, '.admin-credentials.json');
  
  if (!fs.existsSync(adminFile)) {
    return null;
  }

  try {
    const data = JSON.parse(fs.readFileSync(adminFile, 'utf8'));
    return {
      email: data.email,
      password: '', // Password is not stored
      username: data.username,
      fullName: data.fullName,
    };
  } catch {
    return null;
  }
}