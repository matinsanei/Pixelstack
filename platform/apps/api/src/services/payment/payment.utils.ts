import crypto from 'crypto';
import { logger } from '../../utils/logger.js';
import { paymentUrls } from '../../config/shop-settings.js';
import { RequestContextStore } from '../../core/request-context.js';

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
 * Enforces HTTPS in production.
 */
export function buildCallbackUrl(_baseUrl: string, gatewaySlug: string, txId: string): string {
  // Fleet: per-shop callback base (request context); falls back to the
  // legacy explicit env, then the DOMAIN derivation.
  const configured = paymentUrls().callbackUrl;
  const DOMAIN = process.env.DOMAIN_NAME || '';
  let publicUrl = configured || process.env.PAYMENT_CALLBACK_URL || (DOMAIN ? `https://api.${DOMAIN}` : '');

  // Enforce HTTPS in production
  if (process.env.NODE_ENV === 'production' && publicUrl.startsWith('http://')) {
    publicUrl = publicUrl.replace('http://', 'https://');
    logger.warn(`[PaymentUtils] Callback URL was HTTP, forced to HTTPS: ${publicUrl}`);
  }

  // Fleet: stamp the owning shop into the callback URL. Gateway callbacks
  // are UNAUTHENTICATED browser redirects on the platform host (context =
  // 'default'), so without this the callback can never resolve a non-default
  // shop's transaction under RLS. Gateways echo our query string back.
  const shop = RequestContextStore.get().shopId || 'default';
  return `${publicUrl}/api/payments/callback/${gatewaySlug}?txId=${txId}&shop=${encodeURIComponent(shop)}`;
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
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(data).digest('hex');
  const normalizedSig = signature.startsWith('sha256=') ? signature.slice(7) : signature;
  if (expected.length !== normalizedSig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(normalizedSig));
}

/**
 * Verify payment webhook HMAC-SHA256 signature and timestamp replay window.
 * Fail-closed: requires a non-empty secret, a valid timestamp within maxAgeSeconds,
 * and a constant-time HMAC match over `${timestamp}.${payload}` (or raw payload
 * when the gateway signs the raw JSON body alongside the validated timestamp).
 */
export function verifyWebhookSignatureAndTimestamp(
  headers: Record<string, string | string[] | undefined>,
  payload: string,
  secret: string,
  maxAgeSeconds = 300,
): { valid: boolean; reason?: string } {
  if (!secret) {
    return { valid: false, reason: 'webhook_secret_not_configured' };
  }

  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers || {})) {
    if (typeof v === 'string') {
      normalizedHeaders[k.toLowerCase()] = v;
    } else if (Array.isArray(v) && v.length > 0 && typeof v[0] === 'string') {
      normalizedHeaders[k.toLowerCase()] = v[0];
    }
  }

  const signature =
    normalizedHeaders['x-webhook-signature'] ||
    normalizedHeaders['x-signature'] ||
    normalizedHeaders['x-hub-signature-256'] ||
    '';
  if (!signature) {
    return { valid: false, reason: 'missing_signature' };
  }

  const rawTs =
    normalizedHeaders['x-webhook-timestamp'] ||
    normalizedHeaders['x-timestamp'] ||
    '';
  if (!rawTs) {
    return { valid: false, reason: 'missing_timestamp' };
  }

  let tsSeconds: number;
  if (/^\d+$/.test(rawTs.trim())) {
    const num = Number(rawTs.trim());
    // Support both Unix seconds (10 digits) and Unix milliseconds (13 digits)
    tsSeconds = num > 1e12 ? Math.floor(num / 1000) : num;
  } else {
    const parsedMs = Date.parse(rawTs);
    if (!Number.isFinite(parsedMs)) {
      return { valid: false, reason: 'invalid_timestamp' };
    }
    tsSeconds = Math.floor(parsedMs / 1000);
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - tsSeconds) > maxAgeSeconds) {
    return { valid: false, reason: 'timestamp_expired' };
  }

  const signedWithTimestamp = verifyHmac(`${rawTs.trim()}.${payload}`, secret, signature);
  const signedRaw = verifyHmac(payload, secret, signature);
  if (!signedWithTimestamp && !signedRaw) {
    return { valid: false, reason: 'invalid_signature' };
  }

  return { valid: true };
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
