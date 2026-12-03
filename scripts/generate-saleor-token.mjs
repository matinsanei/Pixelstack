#!/usr/bin/env node

/**
 * generate-saleor-token.js
 * 
 * Automatically generates a valid 1-year RS256 Saleor Admin Auth Token
 * using the staff RSA key (/app/private_key.pem or ./private_key.pem)
 * and superuser identity from saleor-db.
 *
 * Saves the token into:
 * 1. PostgreSQL app_settings table (pixelstack_db)
 * 2. Redis pub/sub channel "secret:updated" (instant live hot-reload for all custom-api workers)
 */

import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import pg from 'pg';
const { Client } = pg;
import Redis from 'ioredis';

async function main() {
  console.log('🔍 Locating RSA private key...');
  const keyPaths = [
    process.env.SALEOR_RSA_KEY_PATH,
    '/app/private_key.pem',
    path.resolve(process.cwd(), 'private_key.pem'),
    path.resolve(process.cwd(), '../private_key.pem'),
  ].filter(Boolean);

  let pem = null;
  for (const kp of keyPaths) {
    if (fs.existsSync(kp)) {
      try {
        pem = fs.readFileSync(kp, 'utf8').trim();
        if (pem.includes('PRIVATE KEY')) {
          console.log(`✅ Loaded RSA private key from: ${kp}`);
          break;
        }
      } catch (_) {}
    }
  }

  if (!pem && process.env.RSA_PRIVATE_KEY) {
    pem = process.env.RSA_PRIVATE_KEY.trim();
    console.log('✅ Loaded RSA private key from env RSA_PRIVATE_KEY');
  }

  if (!pem) {
    console.error('❌ Could not find private_key.pem! Ensure ./private_key.pem exists.');
    process.exit(1);
  }

  console.log('🔌 Connecting to saleor-db to find superuser...');
  const saleorUrl = process.env.SALEOR_DB_URL_WRITE ||
    `postgres://${process.env.SALEOR_DB_USER || 'saleor'}:${process.env.SALEOR_DB_PASSWORD || 'strongSaleorPassword123'}@${process.env.SALEOR_DB_HOST || 'saleor-db'}:${process.env.SALEOR_DB_PORT || 5432}/${process.env.SALEOR_DB_NAME || 'saleor'}`;

  const saleorClient = new Client({ connectionString: saleorUrl });
  let user = null;

  try {
    await saleorClient.connect();
    const res = await saleorClient.query(`
      SELECT id, email, is_superuser, is_staff, is_active, jwt_token_key 
      FROM account_user 
      WHERE is_active = true 
      ORDER BY is_superuser DESC, is_staff DESC, id ASC 
      LIMIT 1
    `);
    user = res.rows[0];

    if (!user) {
      console.log('⚠️ No active user found in account_user. Creating default superuser admin@artemify.cloud...');
      const created = await saleorClient.query(`
        INSERT INTO account_user (
          email, password, is_superuser, is_staff, is_active, is_confirmed, jwt_token_key, date_joined
        ) VALUES (
          'admin@artemify.cloud', 'pbkdf2_sha256$600000$dummy$dummy', true, true, true, true, 'admintoken01', NOW()
        )
        ON CONFLICT (email) DO UPDATE 
        SET is_superuser = true, is_staff = true, is_active = true, is_confirmed = true
        RETURNING id, email, is_superuser, is_staff, is_active, jwt_token_key
      `);
      user = created.rows[0];
    }
  } catch (err) {
    console.warn(`⚠️ Warning: Could not query saleor-db directly (${err.message}). Using fallback superuser ID 1.`);
    user = { id: 1, email: 'admin@artemify.cloud', jwt_token_key: 'admintoken01' };
  } finally {
    try { await saleorClient.end(); } catch (_) {}
  }

  console.log(`👤 Using superuser identity: ${user.email} (id: ${user.id})`);

  // Mint RS256 token
  const now = Math.floor(Date.now() / 1000);
  const userGlobalId = Buffer.from(`User:${user.id}`).toString('base64');
  const claims = {
    iat: now,
    exp: now + 365 * 24 * 3600, // 1 year validity
    iss: 'http://localhost:8000/graphql/',
    owner: 'saleor',
    token: user.jwt_token_key || '',
    email: user.email,
    type: 'access',
    user_id: userGlobalId,
    is_staff: true,
  };

  const token = jwt.sign(claims, pem, { algorithm: 'RS256' });
  console.log('\n================ SALEOR_ADMIN_AUTH_TOKEN ================');
  console.log(token);
  console.log('=========================================================\n');

  const dbPassword = process.env.POSTGRES_PASSWORD;
  if (!dbPassword) {
    console.error('❌ POSTGRES_PASSWORD is required (no hardcoded fallback).');
    process.exit(1);
  }

  // Persist into app_settings (pixelstack_db)
  try {
    const appClient = new Client({
      host: process.env.DB_PRIMARY_HOST || process.env.DB_HOST || 'pgbouncer',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.POSTGRES_USER || 'pixelstack',
      password: dbPassword,
      database: process.env.POSTGRES_DB || 'pixelstack_db',
    });
    await appClient.connect();
    await appClient.query(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key varchar(255) PRIMARY KEY,
        value text NOT NULL,
        updated_at timestamp NOT NULL DEFAULT now()
      )
    `);
    await appClient.query(`
      INSERT INTO app_settings (key, value, updated_at)
      VALUES ($1, $2, NOW())
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `, ['SALEOR_ADMIN_AUTH_TOKEN', token]);
    console.log('✅ Successfully persisted SALEOR_ADMIN_AUTH_TOKEN into app_settings table in PostgreSQL.');
    await appClient.end();
  } catch (err) {
    console.warn(`⚠️ Could not save to app_settings table directly: ${err.message}`);
  }

  // Broadcast to Redis
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://redis-master:6379';
    const redis = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 });
    await redis.connect();
    await redis.publish('secret:updated', JSON.stringify({ key: 'SALEOR_ADMIN_AUTH_TOKEN', value: token }));
    console.log('✅ Successfully broadcasted secret:updated to Redis channel (all API workers updated immediately).');
    redis.disconnect();
  } catch (err) {
    console.warn(`⚠️ Could not broadcast to Redis: ${err.message}`);
  }

  console.log('\n✨ DONE! SALEOR_ADMIN_AUTH_TOKEN is now active and ready.');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
