import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGetAvailableGateways = vi.fn();
const mockInitiatePayment = vi.fn();
const mockDbSelect = vi.fn();
const mockDbInsert = vi.fn();
const mockDbDelete = vi.fn();
const mockDbExecute = vi.fn();
const mockUpdateItemQuantity = vi.fn();
const mockMergeGuestCartToUser = vi.fn();

vi.mock('../services/payment/payment.service.js', () => ({
  paymentService: {
    getAvailableGateways: mockGetAvailableGateways,
    initiatePayment: mockInitiatePayment,
  },
}));

vi.mock('../config/drizzle.js', () => ({
  db: {
    select: mockDbSelect,
    insert: mockDbInsert,
    delete: mockDbDelete,
    execute: mockDbExecute,
  },
}));

vi.mock('../services/cartLocal.service.js', () => ({
  addItem: vi.fn(),
  updateItemQuantity: mockUpdateItemQuantity,
  removeItem: vi.fn(),
  clearCart: vi.fn(),
  getCartItemsEnriched: vi.fn().mockResolvedValue([]),
  enrichCartItems: vi.fn().mockResolvedValue([]),
  mergeGuestCartToUser: mockMergeGuestCartToUser,
}));

vi.mock('../utils/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

describe('Catalog checkout & Cart security fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('POST /api/catalog/checkout', () => {
    function setupCatalogItem(price = '50000') {
      mockDbSelect.mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue([
            {
              slug: 'espresso',
              shopId: 'default',
              active: true,
              price,
              currency: 'IRT',
              names: { fa: 'اسپرسو', en: 'Espresso' },
            },
          ]),
        }),
      });
    }

    async function invokeCheckout(body: Record<string, unknown>) {
      const router = (await import('../api/catalog-checkout.routes.js')).default;
      const layer = (router as unknown as { stack: Array<{ route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: Function }> } }> }).stack.find(
        (l) => l.route?.path === '/checkout' && l.route.methods.post,
      );
      const handler = layer!.route!.stack[0]!.handle;
      const json = vi.fn();
      const status = vi.fn(() => ({ json }));
      await handler({ body }, { status, json });
      return { status, json };
    }

    it('rejects fractional quantities with 400 without creating an order', async () => {
      setupCatalogItem();
      const { status } = await invokeCheckout({
        items: [{ slug: 'espresso', quantity: 1.5 }],
        name: 'Test User',
        phone: '09120000000',
      });
      expect(status).toHaveBeenCalledWith(400);
      expect(mockDbInsert).not.toHaveBeenCalled();
    });

    it('returns 503 and does not insert an unpaid order when no payment gateway is available', async () => {
      setupCatalogItem();
      mockGetAvailableGateways.mockResolvedValue([]);

      const { status, json } = await invokeCheckout({
        items: [{ slug: 'espresso', quantity: 2 }],
        name: 'Test User',
        phone: '09120000000',
      });

      expect(status).toHaveBeenCalledWith(503);
      expect(json).toHaveBeenCalledWith({ error: 'No online payment gateway available' });
      expect(mockDbInsert).not.toHaveBeenCalled();
      expect(mockInitiatePayment).not.toHaveBeenCalled();
    });

    it('passes the selected gateway slug (not undefined) to initiatePayment when gateway is specified', async () => {
      setupCatalogItem();
      mockGetAvailableGateways.mockResolvedValue([
        { slug: 'zarinpal', name: 'ZarinPal' },
        { slug: 'idpay', name: 'IDPay' },
      ]);
      mockDbInsert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'ord-1', orderNumber: 'ORD-1' }]),
        }),
      });
      mockInitiatePayment.mockResolvedValue({
        redirectUrl: 'https://pay.example/1',
        transactionId: 'tx-1',
      });

      const { status } = await invokeCheckout({
        items: [{ slug: 'espresso', quantity: 1 }],
        name: 'Test User',
        phone: '09120000000',
        gateway: 'idpay',
      });

      expect(mockInitiatePayment).toHaveBeenCalledWith('ord-1', 'idpay', 'IRT', 'fa');
      expect(status).toHaveBeenCalledWith(201);
    });

    it('deletes the created order and returns 500 if initiatePayment rejects', async () => {
      setupCatalogItem();
      mockGetAvailableGateways.mockResolvedValue([{ slug: 'zarinpal', name: 'ZarinPal' }]);
      mockDbInsert.mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([{ id: 'ord-fail-1', orderNumber: 'ORD-FAIL-1' }]),
        }),
      });
      const mockDeleteWhere = vi.fn().mockResolvedValue(undefined);
      mockDbDelete.mockReturnValue({ where: mockDeleteWhere });
      mockInitiatePayment.mockRejectedValue(new Error('Gateway timeout'));

      const { status } = await invokeCheckout({
        items: [{ slug: 'espresso', quantity: 1 }],
        name: 'Test User',
        phone: '09120000000',
      });

      expect(mockDbDelete).toHaveBeenCalled();
      expect(mockDeleteWhere).toHaveBeenCalled();
      expect(status).toHaveBeenCalledWith(500);
    });
  });

  describe('Cart controller security', () => {
    it('updateItem rejects negative, fractional, null, empty, and NaN quantities', async () => {
      const { updateItem } = await import('../api/cartUnified.controller.js');
      for (const badQty of [-1, -1.5, 1.5, null, '', 'abc', NaN, true]) {
        const next = vi.fn();
        await updateItem(
          {
            params: { variantId: 'var-1' },
            body: { quantity: badQty },
            user: { userId: 'user-1' },
          } as never,
          { json: vi.fn() } as never,
          next,
        );
        expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
      }
      expect(mockUpdateItemQuantity).not.toHaveBeenCalled();
    });

    it('migrateGuestCart ignores req.body.guestId to prevent guest cart IDOR', async () => {
      const { migrateGuestCart } = await import('../api/cartUnified.controller.js');
      const json = vi.fn();
      const clearCookie = vi.fn();
      await migrateGuestCart(
        {
          user: { userId: 'attacker-user-1' },
          guestId: undefined,
          body: { guestId: 'victim-guest-uuid' },
        } as never,
        { json, clearCookie } as never,
        vi.fn(),
      );

      expect(mockMergeGuestCartToUser).not.toHaveBeenCalled();
      expect(json).toHaveBeenCalledWith({
        success: true,
        data: { message: 'No guest cart to migrate', migratedItemsCount: 0 },
      });
    });
  });
});
