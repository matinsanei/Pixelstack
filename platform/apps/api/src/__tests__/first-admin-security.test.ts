import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  shopId: 'default',
  createSessionAndSetCookie: vi.fn().mockResolvedValue({ accessToken: 'tok' }),
  getSessionInfo: vi.fn().mockReturnValue({ ipAddress: '127.0.0.1', userAgent: 'vitest' }),
  transaction: vi.fn(),
  select: vi.fn(),
}));

vi.mock('../core/request-context.js', () => ({
  RequestContextStore: { get: () => ({ shopId: mocks.shopId }) },
}));

vi.mock('../api/auth-controller/helpers.js', () => ({
  createSessionAndSetCookie: mocks.createSessionAndSetCookie,
  getSessionInfo: mocks.getSessionInfo,
}));

vi.mock('../services/auth-orchestrator/helpers.js', () => ({
  hashPassword: vi.fn().mockResolvedValue('hashed-pw'),
}));

vi.mock('../config/drizzle.js', () => ({
  db: {
    transaction: mocks.transaction,
    select: mocks.select,
  },
}));

vi.mock('../utils/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { handleCreateFirstAdmin } from '../api/auth-controller/handlers/first-admin.handlers.js';

function makeRes() {
  const res: Record<string, unknown> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.cookie = vi.fn().mockReturnValue(res);
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
}

describe('First Admin security (Issue #315)', () => {
  const origEnable = process.env.ENABLE_FIRST_ADMIN;
  const origDisable = process.env.DISABLE_FIRST_ADMIN;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.shopId = 'default';
    delete process.env.ENABLE_FIRST_ADMIN;
    delete process.env.DISABLE_FIRST_ADMIN;
  });

  afterEach(() => {
    if (origEnable === undefined) delete process.env.ENABLE_FIRST_ADMIN;
    else process.env.ENABLE_FIRST_ADMIN = origEnable;
    if (origDisable === undefined) delete process.env.DISABLE_FIRST_ADMIN;
    else process.env.DISABLE_FIRST_ADMIN = origDisable;
  });

  it('rejects when ENABLE_FIRST_ADMIN is not true', async () => {
    const req = { body: { email: 'a@b.com', password: 'password123' }, headers: {} };
    const res = makeRes();
    await handleCreateFirstAdmin(req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects when DISABLE_FIRST_ADMIN is true even if ENABLE_FIRST_ADMIN is true', async () => {
    process.env.ENABLE_FIRST_ADMIN = 'true';
    process.env.DISABLE_FIRST_ADMIN = 'true';
    const req = { body: { email: 'a@b.com', password: 'password123' }, headers: {} };
    const res = makeRes();
    await handleCreateFirstAdmin(req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('blocks first-admin creation on non-default tenants (e.g. hub or shop-a)', async () => {
    process.env.ENABLE_FIRST_ADMIN = 'true';
    mocks.shopId = 'hub';
    const req = { body: { email: 'a@b.com', password: 'password123' }, headers: {} };
    const res = makeRes();
    await handleCreateFirstAdmin(req, res, vi.fn());
    expect(res.status).toHaveBeenCalledWith(403);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('uses session-backed createSessionAndSetCookie on default tenant when enabled', async () => {
    process.env.ENABLE_FIRST_ADMIN = 'true';
    mocks.shopId = 'default';
    const createdUser = {
      id: 'user-1',
      email: 'admin@example.com',
      role: 'admin',
      firstName: 'Admin',
      lastName: 'User',
    };
    mocks.transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        execute: vi.fn().mockResolvedValue({ rows: [{ cnt: 0 }] }),
        select: vi.fn().mockReturnValue({
          from: () => ({ where: () => ({ limit: () => Promise.resolve([]) }) }),
        }),
        insert: vi.fn().mockReturnValue({
          values: () => ({ returning: () => Promise.resolve([createdUser]) }),
        }),
      };
      return cb(tx);
    });

    const req = {
      body: { email: 'admin@example.com', password: 'password123' },
      headers: {},
    };
    const res = makeRes();
    await handleCreateFirstAdmin(req, res, vi.fn());

    expect(mocks.createSessionAndSetCookie).toHaveBeenCalledWith(
      res,
      { id: 'user-1', roles: ['admin'] },
      { ipAddress: '127.0.0.1', userAgent: 'vitest' },
      null,
      'first-admin',
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });
});
