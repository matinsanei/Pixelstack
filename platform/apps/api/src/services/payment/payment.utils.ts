import crypto from 'crypto';

/**
 * Generate a unique transaction reference for a gateway.
 */
export function generateTxRef(prefix = 'pxs'): string {
  const ts = Date.now().toString(36);
  const rand = crypto.randomBytes(6).toString('hex');
  return `${prefix}_${ts}_${rand}`;
}

/**
 * Build the callback URL for gateway redirects.
 * This is the URL the gateway redirects the user back to.
 */
export function buildCallbackUrl(_baseUrl: string, gatewaySlug: string, txId: string): string {
  const publicUrl = process.env.PAYMENT_CALLBACK_URL || 'https://api.pixelstack.cloud';
  return `${publicUrl}/api/payments/callback/${gatewaySlug}?txId=${txId}`;
}

/**
 * Build the return URL (where user lands after payment).
 */
export function buildReturnUrl(baseUrl: string, txId: string): string {
  return `${baseUrl}/payment/success?txId=${txId}`;
}

/**
 * Verify HMAC signature (used by some gateways like ZarinPal).
 */
export function verifyHmac(data: string, secret: string, signature: string): boolean {
  const expected = crypto.createHmac('sha256', secret).update(data).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

/**
 * Mask sensitive config values for logging.
 */
export function maskConfig(config: Record<string, any>): Record<string, any> {
  const masked: Record<string, any> = {};
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === 'string' && (key.includes('key') || key.includes('secret') || key.includes('password'))) {
      masked[key] = value.slice(0, 4) + '****';
    } else {
      masked[key] = value;
    }
  }
  return masked;
}
