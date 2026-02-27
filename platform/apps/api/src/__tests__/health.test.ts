import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('Health Check', () => {
  it('GET /health returns 200', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBeDefined();
  });
});

describe('Auth Flow', () => {
  const testEmail = `test_${Date.now()}@test.com`;

  it('POST /auth/register creates a user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: testEmail, password: 'Test1234!', username: `user_${Date.now()}`, full_name: 'Test' });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
  });

  it('POST /auth/login authenticates user', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: testEmail, password: 'Test1234!' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
  });
});
