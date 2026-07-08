#!/usr/bin/env node

import { Client } from 'pg';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';

async function setupFirstAdmin() {
  console.log('🚀 Setting up first admin user...');
  
  // Read environment variables
  const {
    POSTGRES_USER = 'pixelstack',
    POSTGRES_PASSWORD = 'pixelstack',
    POSTGRES_DB = 'pixelstack_db',
    ADMIN_EMAIL = 'admin@localhost',
    ADMIN_USERNAME = 'admin',
    ADMIN_PASSWORD = 'AdminPass123',
    ADMIN_FULL_NAME = 'Admin User'
  } = process.env;

  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: POSTGRES_USER,
    password: POSTGRES_PASSWORD,
    database: POSTGRES_DB,
  });

  try {
    await client.connect();
    console.log('✅ Connected to PostgreSQL');

    // Check if admin user already exists in custom API users table
    const usersResult = await client.query(
      'SELECT id FROM users WHERE email = $1 OR username = $2',
      [ADMIN_EMAIL, ADMIN_USERNAME]
    );

    if (usersResult.rows.length > 0) {
      console.log('✅ Admin user already exists in users table');
    } else {
      // Create admin user in custom API users table
      const userId = randomBytes(16).toString('hex');
      const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
      
      await client.query(`
        INSERT INTO users (id, email, username, password_hash, first_name, last_name, role, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      `, [
        userId,
        ADMIN_EMAIL,
        ADMIN_USERNAME,
        passwordHash,
        ADMIN_FULL_NAME.split(' ')[0] || 'Admin',
        ADMIN_FULL_NAME.split(' ').slice(1).join(' ') || 'User',
        'admin'
      ]);
      
      console.log('✅ Created admin user in users table');
    }

    // Check if admin user exists in Strapi admin_users table
    const strapiResult = await client.query(
      'SELECT id FROM admin_users WHERE email = $1 OR username = $2',
      [ADMIN_EMAIL, ADMIN_USERNAME]
    );

    if (strapiResult.rows.length > 0) {
      console.log('✅ Admin user already exists in Strapi admin_users table');
    } else {
      // Create admin user in Strapi (if Strapi is configured to use same database)
      // Note: This is a simplified version - actual Strapi user creation is more complex
      console.log('⚠️  Strapi admin user creation requires Strapi initialization');
      console.log('⚠️  You need to create Strapi admin via the web interface');
    }

    // Check if we need to set up the welcome page flag
    const configResult = await client.query(
      'SELECT value FROM system_config WHERE key = $1',
      ['first_time_setup']
    );

    if (configResult.rows.length === 0) {
      await client.query(`
        INSERT INTO system_config (key, value, created_at, updated_at)
        VALUES ($1, $2, NOW(), NOW())
      `, ['first_time_setup', 'pending']);
      
      console.log('✅ Set first_time_setup flag to pending');
    }

    console.log('🎉 First admin setup completed successfully!');
    console.log('');
    console.log('📋 Admin Credentials:');
    console.log(`   Email: ${ADMIN_EMAIL}`);
    console.log(`   Username: ${ADMIN_USERNAME}`);
    console.log(`   Password: ${ADMIN_PASSWORD}`);
    console.log('');
    console.log('⚠️  IMPORTANT: Change the password after first login!');

  } catch (error) {
    console.error('❌ Error setting up admin user:', error.message);
    console.error('Full error:', error);
    
    // Try alternative approach - just log the credentials
    console.log('');
    console.log('📋 Admin Credentials (manual setup required):');
    console.log(`   Email: ${ADMIN_EMAIL}`);
    console.log(`   Username: ${ADMIN_USERNAME}`);
    console.log(`   Password: ${ADMIN_PASSWORD}`);
    console.log('');
    console.log('🔧 Manual setup steps:');
    console.log('   1. Go to the admin panel login page');
    console.log('   2. Use the credentials above');
    console.log('   3. If login fails, use the "Create first admin" form');
    
  } finally {
    await client.end();
  }
}

// Handle command line arguments
const args = process.argv.slice(2);
const action = args[0];

if (action === 'setup') {
  setupFirstAdmin().catch(console.error);
} else {
  console.log('Usage: node setup-first-admin.js setup');
  console.log('This script sets up the first admin user in the database.');
  process.exit(1);
}