import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UpdateOrderSchema, UpdateStatusSchema } from '../modules/orders/dto/update-order.dto.js';
import { RequestContextStore } from '../core/request-context.js';

const mockFindById = vi.fn();
const mockFindByIdAndUserId = vi.fn();
const mockUpdate = vi.fn();
const mockAddStatusHistory = vi.fn();
const mockUpdateStatusWithHistory = vi.fn();

vi.mock('../modules/orders/orders.repository.js', () => ({
  ordersRepository: {
    findAll: vi.fn(),
    findById: mockFindById,
    findByIdAndUserId: mockFindByIdAndUserId,
    create: vi.fn(),
    createItems: vi.fn(),
    update: mockUpdate,
    findItemsByOrderId: vi.fn(),
    addStatusHistory: mockAddStatusHistory,
    updateStatusWithHistory: mockUpdateStatusWithHistory,
    findStatusHistory: vi.fn(),
  },
}));

vi.mock('../config/drizzle.js', () => ({
  db: { transaction: vi.fn() },
  readDb: {},
  pool: {},
}));

vi.mock('../services/metrics.service.js', () => ({
  trackOrder: vi.fn(),
  trackOrderCreated: vi.fn(),
  trackRevenue: vi.fn(),
  trackError: vi.fn(),
  updateRedisConnectionStatus: vi.fn(),
  updateCacheHitRate: vi.fn(),
  trackCacheOperation: vi.fn(),
}));

vi.mock('../utils/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('../middlewares/auth.middleware.js', () => ({
  authMiddleware: (_req: unknown, _res: unknown, next: () => void) => next(),
}));

vi.mock('../middlewares/shopAdmin.middleware.js', () => ({
  shopAdminMiddleware: function shopAdminMiddleware(_req: unknown, _res: unknown, next: () => void) {
    next();
  },
  isPlatformAdmin: (req: { user?: { roles?: string[] } }) =>
    Array.isArray(req.user?.roles) && req.user.roles.includes('admin'),
}));

describe('Orders security (Issue #102)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('UpdateOrderSchema', () => {
    it('accepts customer-safe notes and metadata', () => {
      const parsed = UpdateOrderSchema.safeParse({
        notes: 'Leave at reception',
        metadata: { giftWrap: true },
      });
      expect(parsed.success).toBe(true);
    });

    it.each([
      { paymentStatus: 'paid' },
      { status: 'delivered' },
      { trackingNumber: 'TRK-999' },
      { estimatedDelivery: '2026-12-20T00:00:00Z' },
      { totalAmount: 0 },
    ])('rejects authoritative field %o', (payload) => {
      const parsed = UpdateOrderSchema.safeParse(payload);
      expect(parsed.success).toBe(false);
    });
  });

  describe('UpdateStatusSchema', () => {
    it('accepts valid status and optional comment', () => {
      const parsed = UpdateStatusSchema.safeParse({
        status: 'confirmed',
        comment: 'Confirmed by shop admin',
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects paymentStatus in status update payload', () => {
      const parsed = UpdateStatusSchema.safeParse({
        status: 'confirmed',
        paymentStatus: 'paid',
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('createOrder controller', () => {
    it('returns 410 Gone directing callers to /api/payments/checkout', async () => {
      const { createOrder } = await import('../modules/orders/orders.controller.js');
      const json = vi.fn();
      const status = vi.fn(() => ({ json }));
      await createOrder({} as never, { status } as never);
      expect(status).toHaveBeenCalledWith(410);
      expect(json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          message: expect.stringContaining('/api/payments/checkout'),
        }),
      );
    });
  });

  describe('ordersService', () => {
    it('updateOrder forwards only notes and metadata', async () => {
      const { ordersService } = await import('../modules/orders/orders.service.js');
      mockFindByIdAndUserId.mockResolvedValue({ id: 'ord-1', userId: 'user-1' });
      mockUpdate.mockResolvedValue({ id: 'ord-1', notes: 'ok' });

      await ordersService.updateOrder('ord-1', 'user-1', {
        notes: 'ok',
        paymentStatus: 'paid',
        status: 'delivered',
      } as never);

      expect(mockUpdate).toHaveBeenCalledWith('ord-1', { notes: 'ok' });
    });

    it('createOrder rejects negative totals', async () => {
      const { ordersService } = await import('../modules/orders/orders.service.js');
      await expect(
        ordersService.createOrder('user-1', {
          currency: 'IRR',
          shippingCost: 0,
          discountAmount: 5000,
          items: [{ quantity: 1, unitPrice: 1000, taxRate: 0, discountAmount: 0, metadata: {} }],
          metadata: {},
        }),
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    it('updateStatus blocks cross-shop updates for non-platform admins', async () => {
      const { ordersService } = await import('../modules/orders/orders.service.js');
      mockFindById.mockResolvedValue({ id: 'ord-1', shopId: 'shop-b', status: 'pending' });

      await expect(
        RequestContextStore.run({ channelSlug: 'default-channel', locale: 'en', shopId: 'shop-a' }, () =>
          ordersService.updateStatus('ord-1', 'admin-1', { status: 'confirmed' }, { isPlatformAdmin: false }),
        ),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(mockUpdateStatusWithHistory).not.toHaveBeenCalled();
    });

    it('updateStatus allows platform admins across shops', async () => {
      const { ordersService } = await import('../modules/orders/orders.service.js');
      mockFindById.mockResolvedValue({ id: 'ord-1', shopId: 'shop-b', status: 'pending' });
      mockUpdateStatusWithHistory.mockResolvedValue({ id: 'ord-1', status: 'confirmed' });

      const res = await RequestContextStore.run(
        { channelSlug: 'default-channel', locale: 'en', shopId: 'shop-a' },
        () => ordersService.updateStatus('ord-1', 'admin-1', { status: 'confirmed' }, { isPlatformAdmin: true }),
      );

      expect(res).toEqual({ id: 'ord-1', status: 'confirmed' });
      expect(mockUpdateStatusWithHistory).toHaveBeenCalledWith('ord-1', 'confirmed', 'admin-1', undefined, 'pending');
    });
  });

  describe('orders.routes', () => {
    it('gates PATCH /:id/status behind shopAdminMiddleware', async () => {
      const router = (await import('../modules/orders/orders.routes.js')).default;
      const statusLayer = (router as unknown as { stack: Array<{ route?: { path: string; methods: Record<string, boolean>; stack: Array<{ name: string }> } }> }).stack.find(
        (layer) => layer.route?.path === '/:id/status' && layer.route.methods.patch,
      );
      expect(statusLayer).toBeDefined();
      const handlerNames = statusLayer!.route!.stack.map((s) => s.name);
      expect(handlerNames).toContain('shopAdminMiddleware');
    });
  });
});
