/**
 * Payment Gateway Adapter Interface
 *
 * Every payment gateway must implement this interface.
 * The PaymentService orchestrator uses only this contract —
 * no gateway-specific code leaks into the service layer.
 */

export type PaymentStatus = 'pending' | 'processing' | 'success' | 'failed' | 'refunded';

export interface CreateTransactionInput {
  orderId: string;
  amount: number;
  currency: string;
  description?: string;
  metadata?: Record<string, any>;
  callbackUrl: string;
  returnUrl: string;
}

export interface PaymentResult {
  transactionId: string;
  gatewayTxId?: string;
  redirectUrl?: string;
  clientSecret?: string;
  status: PaymentStatus;
  raw?: any;
}

export interface VerifyInput {
  gatewayTxId: string;
  callbackData: Record<string, any>;
  signature?: string;
}

export interface VerifyResult {
  status: PaymentStatus;
  gatewayTxId: string;
  amount?: number;
  raw?: any;
}

export interface RefundInput {
  gatewayTxId: string;
  amount?: number;
  reason?: string;
}

export interface RefundResult {
  status: 'success' | 'failed';
  refundId?: string;
  raw?: any;
}

export interface PaymentGatewayConfig {
  [key: string]: any;
}

export interface PaymentGatewayAdapter {
  /** Unique slug matching the DB record */
  readonly slug: string;

  /** Initialize a payment session. Returns redirect URL or embedded payment data. */
  createTransaction(input: CreateTransactionInput, config: PaymentGatewayConfig): Promise<PaymentResult>;

  /** Verify a payment after callback/webhook. */
  verifyTransaction(input: VerifyInput, config: PaymentGatewayConfig): Promise<VerifyResult>;

  /** Refund a completed payment (optional — some gateways don't support this). */
  refundTransaction?(input: RefundInput, config: PaymentGatewayConfig): Promise<RefundResult>;

  /** Health check — can the gateway API be reached? */
  healthCheck?(config: PaymentGatewayConfig): Promise<boolean>;
}
