import { describe, it, expect } from 'vitest';
import { Client } from 'pg';
import request from 'supertest';

// Health/auth tests are integration tests — they need a real database.
// Skip them cleanly when Postgres is not reachable (e.g. local runs).
const dbReady = await probeDatabase();

async function probeDatabase(): Promise<boolean> {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.POSTGRES_USER || 'postgres',
    password: process.env.POSTGRES_PASSWORD || '',
    database: process.env.POSTGRES_DB || 'postgres',
    connectionTimeoutMillis: 1500,
  });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

describe.skipIf(!dbReady)('Health Check', () => {
  it('GET /health returns 200', async () => {
    const { default: app } = await import('../app.js');
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBeDefined();
  });
});

describe.skipIf(!dbReady)('Auth Flow', () => {
  const testEmail = `test_${Date.now()}@test.com`;

  it('POST /auth/register creates a user', async () => {
    const { default: app } = await import('../app.js');
    const res = await request(app)
      .post('/auth/register')
      .send({ email: testEmail, password: 'Test1234!', username: `user_${Date.now()}`, full_name: 'Test' });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
  });

  it('POST /auth/login authenticates user', async () => {
    const { default: app } = await import('../app.js');
    const res = await request(app)
      .post('/auth/login')
      .send({ email: testEmail, password: 'Test1234!' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });
});
