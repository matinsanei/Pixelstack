export interface IOrder {
  id: string;
  userId: string;
  orderNumber: string;
  saleorOrderId: string | null;
  status: 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded';
  paymentStatus: 'unpaid' | 'paid' | 'partially_paid' | 'refunded';
  shippingAddressId: string | null;
  billingAddressId: string | null;
  subtotal: string;
  taxAmount: string;
  shippingCost: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  currency: string;
  notes: string | null;
  trackingNumber: string | null;
  estimatedDelivery: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date | null;
  updatedAt: Date | null;
}
