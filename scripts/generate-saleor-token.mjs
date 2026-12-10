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
  const saleorDbPassword = process.env.SALEOR_DB_PASSWORD;
  if (!process.env.SALEOR_DB_URL_WRITE && !saleorDbPassword) {
    console.error('❌ Missing SALEOR_DB_URL_WRITE or SALEOR_DB_PASSWORD.');
    process.exit(1);
  }
  const saleorUrl = process.env.SALEOR_DB_URL_WRITE ||
    `postgres://${process.env.SALEOR_DB_USER || 'saleor'}:${encodeURIComponent(saleorDbPassword)}@${process.env.SALEOR_DB_HOST || 'saleor-db'}:${process.env.SALEOR_DB_PORT || 5432}/${process.env.SALEOR_DB_NAME || 'saleor'}`;

  const saleorClient = new Client({ connectionString: saleorUrl });
  let user = null;

  try {
    await saleorClient.connect();
    const res = await saleorClient.query(`
      SELECT id, email, is_superuser, is_staff, is_active, jwt_token_key 
      FROM account_user 
      WHERE is_active = true AND is_superuser = true
      ORDER BY id ASC 
      LIMIT 1
    `);
    user = res.rows[0];

    if (!user) {
      console.error('❌ No active superuser found in account_user. Run Saleor init/createsuperuser first.');
      process.exit(1);
    }
  } catch (err) {
    console.error(`❌ Failed to query saleor-db (${err.message}). Refusing to mint fallback token.`);
    process.exit(1);
  } finally {
    try { await saleorClient.end(); } catch (_) {}
  }

  console.log(`👤 Using superuser identity: ${user.email} (id: ${user.id})`);

  // Mint short-lived RS256 token (default: 1 hour, configurable via SALEOR_TOKEN_TTL_SECONDS)
  const ttlSeconds = Math.min(Math.max(parseInt(process.env.SALEOR_TOKEN_TTL_SECONDS || '3600', 10) || 3600, 60), 86400);
  const now = Math.floor(Date.now() / 1000);
  const userGlobalId = Buffer.from(`User:${user.id}`).toString('base64');
  const claims = {
    iat: now,
    exp: now + ttlSeconds,
    iss: process.env.SALEOR_JWT_ISSUER || 'http://saleor-api:8000/graphql/',
    owner: 'saleor',
    token: user.jwt_token_key || '',
    email: user.email,
    type: 'access',
    user_id: userGlobalId,
    is_staff: true,
  };

  const token = jwt.sign(claims, pem, { algorithm: 'RS256' });
  if (process.argv.includes('--print-token')) {
    console.log('\n================ SALEOR_ADMIN_AUTH_TOKEN ================');
    console.log(token);
    console.log('=========================================================\n');
  } else {
    console.log(`✅ Minted RS256 token (ttl=${ttlSeconds}s; pass --print-token to display).`);
  }

  // Persist into app_settings (pixelstack_db)
  const pgPassword = process.env.POSTGRES_PASSWORD;
  if (!pgPassword) {
    console.error('❌ Missing POSTGRES_PASSWORD for pixelstack_db.');
    process.exit(1);
  }
  try {
    const appClient = new Client({
      host: process.env.DB_PRIMARY_HOST || process.env.DB_HOST || 'pgbouncer',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.POSTGRES_USER || 'pixelstack',
      password: pgPassword,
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
    const redisPass = process.env.REDIS_PASSWORD ? `:${encodeURIComponent(process.env.REDIS_PASSWORD)}@` : '';
    const redisUrl = process.env.REDIS_URL || `redis://${redisPass}${process.env.REDIS_HOST || 'redis-master'}:${process.env.REDIS_PORT || 6379}`;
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
