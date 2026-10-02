/**
 * ZarinPal Payment Gateway — Full Production Implementation
 *
 * REST API v4 — https://www.zarinpal.com/docs/paymentGateway/
 *
 * Payment flow:
 *   1. createTransaction  → POST /payment/request.json  → authority + redirect URL
 *   2. User pays on ZarinPal
 *   3. ZarinPal redirects → callback_url?Authority=A...&Status=OK|NOK
 *   4. verifyTransaction  → POST /payment/verify.json   → ref_id + card_pan
 *
 * Extra endpoints:
 *   inquireTransaction → POST /payment/inquiry.json     → status poll (NOT verify)
 *   fetchUnverified    → POST /payment/unVerified.json  → reconciliation aid
 *   refundTransaction  → POST /payment/reverse.json     → instant refund ≤30 min
 *
 * ── Environment variables (override / fallback for DB config) ────────────────
 *
 *   ZARINPAL_SANDBOX=true        → always use sandbox regardless of DB config
 *                                   (easiest way to switch envs without touching DB)
 *   ZARINPAL_MERCHANT_ID=xxx     → fallback if DB payment_gateways.config is empty
 *   ZARINPAL_ACCESS_TOKEN=xxx    → fallback for refund API (DB config has priority)
 *
 * Config priority:
 *   ZARINPAL_SANDBOX   : env overrides DB  (infra-level switch)
 *   ZARINPAL_MERCHANT_ID: DB overrides env  (per-merchant in multi-tenant)
 *   ZARINPAL_ACCESS_TOKEN: DB overrides env
 *
 * ── Security invariants ──────────────────────────────────────────────────────
 *
 *   • auto_verify=true (default) — ZarinPal verifies with the bank automatically.
 *     This is the SAFEST choice: if our server crashes during the callback, the
 *     payment is still secured. We still call verify ourselves (code=101 = already
 *     verified = idempotent success) to record ref_id and card_pan.
 *
 *   • verifyTransaction is called unconditionally regardless of Status=OK|NOK.
 *     A forged Status=NOK in the callback would otherwise suppress verification
 *     of a real successful payment.
 *
 *   • The amount sent to verify is always read from OUR database, never the callback.
 *
 *   • code=101 (already verified) → treated as success for duplicate callbacks.
 *
 *   • Every HTTP call has an AbortController hard timeout.
 *
 * ── Sandbox ──────────────────────────────────────────────────────────────────
 *
 *   Set ZARINPAL_SANDBOX=true in .env  OR  sandbox=true in DB gateway config.
 *   Sandbox uses sandbox.zarinpal.com — authorities start with 'S'.
 *   Use any UUID as merchantId in sandbox.
 */

import type {
  PaymentGatewayAdapter,
  PaymentGatewayConfig,
  CreateTransactionInput,
  PaymentResult,
  VerifyInput,
  VerifyResult,
  RefundInput,
  RefundResult,
  InquiryResult,
  UnverifiedTransaction,
} from '../payment.interface.js';
import { logger } from '../../../utils/logger.js';
import { paymentCircuitBreaker } from '../../circuit-breaker.service.js';
import { zarinpalConfig } from '../../../config/shop-settings.js';

// ─── Config shape ─────────────────────────────────────────────────────────────

interface ZarinPalConfig extends PaymentGatewayConfig {
  /** 36-char merchant UUID from ZarinPal panel → Settings → Terminal */
  merchantId: string;
  /** true → sandbox.zarinpal.com, false → payment.zarinpal.com */
  sandbox: boolean;
  /**
   * OAuth2 access token — required only for full refund API (after 30-min window).
   * Obtain from: ZarinPal panel → Active Sessions.
   * Not needed for standard payment + verify + reverse flows.
   */
  accessToken: string;
}

// ─── Config resolver ──────────────────────────────────────────────────────────
//
// Merges environment variables with the DB gateway config row.
// Priority rules:
//   ZARINPAL_SANDBOX    → env OVERRIDES DB (infrastructure-level switch)
//   ZARINPAL_MERCHANT_ID → DB overrides env (per-merchant in multi-tenant)
//   ZARINPAL_ACCESS_TOKEN → DB overrides env
//
function resolveConfig(raw: PaymentGatewayConfig): ZarinPalConfig {
  // Fleet tiers: explicit DB row > shop override (<BASE>_<SHOP>) > legacy env.
  // (The DB row wins because it is the seller's own saved credential; the
  // shop override covers sellers without a gateway row yet.)
  const shop = zarinpalConfig();
  // ZARINPAL_SANDBOX=true in .env → always sandbox regardless of DB config.
  // Not set in env → fall back to DB config value → default false (production).
  const envSandbox = process.env.ZARINPAL_SANDBOX;
  const sandbox = envSandbox !== undefined
    ? envSandbox.toLowerCase() === 'true'
    : Boolean(raw.sandbox ?? shop.sandbox ?? false);

  // merchantId: DB config first, then shop override, then env fallback
  const merchantId = String(raw.merchantId || shop.merchantId || process.env.ZARINPAL_MERCHANT_ID || '');

  // accessToken: DB config first (may contain per-merchant token), then shop override, then env fallback
  const accessToken = String(raw.accessToken || shop.accessToken || process.env.ZARINPAL_ACCESS_TOKEN || '');

  return { merchantId, sandbox, accessToken };
}

// ─── ZarinPal response types ──────────────────────────────────────────────────

interface ZpRequestData {
  code: number;
  message: string;
  authority: string;
  fee_type: 'Merchant' | 'Payer';
  fee: number;
}

interface ZpVerifyData {
  code: number;
  message: string;
  ref_id: number;
  card_pan: string;
  card_hash: string;
  fee_type: 'Merchant' | 'Payer';
  fee: number;
  amount?: number;
}

interface ZpReverseData {
  code: number;
  message: string;
}

interface ZpInquiryData {
  status: 'VERIFIED' | 'PAID' | 'IN_BANK' | 'FAILED' | 'REVERSED';
  code: number;
  message: string;
}

interface ZpUnverifiedData {
  code: string | number;
  message: string;
  authorities: Array<{
    authority: string;
    amount: number;
    callback_url: string;
    referer: string;
    date: string;
  }>;
}

interface ZpResponse<T> {
  data: T;
  errors: Array<{ code?: number; message?: string; validations?: unknown[] }> | Record<string, unknown> | [];
}

// ─── Endpoints ────────────────────────────────────────────────────────────────

const PROD_API = 'https://payment.zarinpal.com/pg/v4/payment';
const SAND_API = 'https://sandbox.zarinpal.com/pg/v4/payment';
const PROD_STARTPAY = 'https://payment.zarinpal.com/pg/StartPay';
const SAND_STARTPAY = 'https://sandbox.zarinpal.com/pg/StartPay';

// ─── Business rules ───────────────────────────────────────────────────────────

const MIN_IRR = 10_000;   // Rials minimum
const MIN_IRT = 1_000;    // Tomans minimum
const MAX_DESC_LEN = 500;      // ZarinPal description character limit
const REVERSE_WINDOW_MS = 29 * 60 * 1000; // 29 min safety margin (limit is 30)

// ─── Timeouts ────────────────────────────────────────────────────────────────

const T_REQUEST = 15_000;
const T_VERIFY = 15_000;
const T_REVERSE = 10_000;
const T_INQUIRY = 10_000;
const T_UNVERIFIED = 10_000;
const T_HEALTHCHECK = 5_000;

// ─── Error catalogue ─────────────────────────────────────────────────────────

const ZP_ERRORS: Record<number, string> = {
  [-9]: 'Validation error — check merchant_id, callback_url, description (max 500 chars), amount range',
  [-10]: 'Invalid merchant_id or server IP not whitelisted — set IP in ZarinPal panel',
  [-11]: 'Merchant terminal inactive — contact ZarinPal support',
  [-12]: 'Rate limit exceeded — too many requests in a short window',
  [-13]: 'Transaction limit reached — complete merchant document verification',
  [-14]: 'Callback URL domain does not match registered terminal domain',
  [-15]: 'Terminal suspended — contact ZarinPal support',
  [-16]: 'Merchant verification level below Silver',
  [-17]: 'Merchant restricted at Blue level',
  [-18]: 'Referrer domain does not match registered domain',
  [-19]: 'Transactions banned for this terminal',
  [-30]: 'Floating wage split not permitted for this terminal',
  [-31]: 'No bank account configured for wage split — add one in ZarinPal panel',
  [-32]: 'Wage total exceeds transaction amount',
  [-33]: 'Floating wage percentages invalid',
  [-34]: 'Fixed wage total exceeds transaction amount',
  [-35]: 'Too many wage recipients',
  [-36]: 'Minimum wage split is 10,000 Rials',
  [-37]: 'One or more IBANs for wage split inactive at bank',
  [-38]: 'IBAN not correctly configured in Shaparak',
  [-39]: 'Wage split error — contact ZarinPal support',
  [-40]: 'Invalid expire_in parameter',
  [-41]: 'Amount exceeds maximum of 100,000,000 Tomans',
  [-50]: 'Amount mismatch — verify amount differs from payment request amount',
  [-51]: 'Payment unsuccessful or cancelled by user',
  [-52]: 'Unexpected ZarinPal error — contact support',
  [-53]: 'Payment does not belong to this merchant_id',
  [-54]: 'Invalid authority',
  [-55]: 'Transaction not found',
  [-60]: 'Cannot reverse — transaction not eligible at bank',
  [-61]: 'Transaction not in success state or already reversed',
  [-62]: 'Server IP not configured for terminal — set IP in ZarinPal panel',
  [-63]: '30-minute reversal window has expired',
  [100]: 'Success',
  [101]: 'Already verified (idempotent)',
};

function zpErr(code: number): string {
  return ZP_ERRORS[code] ?? `Unknown ZarinPal error code: ${code}`;
}

// ─── HTTP helper ──────────────────────────────────────────────────────────────

async function zpPost<T>(
  url: string,
  body: Record<string, unknown>,
  timeoutMs: number,
): Promise<ZpResponse<T>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    // Circuit-broken: 3 consecutive failures open the payment circuit so we
    // fail fast instead of hammering a down gateway during an outage.
    const res = await paymentCircuitBreaker.execute(async () => {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });

      if (!resp.ok) {
        const snippet = await resp.text().catch(() => '');
        throw new Error(`ZarinPal HTTP ${resp.status} ${resp.statusText}: ${snippet.slice(0, 200)}`);
      }

      return (await resp.json()) as ZpResponse<T>;
    });

    return res;
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw new Error(`ZarinPal timeout (${timeoutMs}ms) — ${url}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ─── Masking helper ───────────────────────────────────────────────────────────

/** Mask a card PAN — show only last 4 digits: 502229******5995 */
function maskPan(pan: string | null | undefined): string | null {
  if (!pan) return null;
  return pan.replace(/\d(?=\d{4})/g, '*');
}

// ─── Gateway ─────────────────────────────────────────────────────────────────

export class ZarinPalGateway implements PaymentGatewayAdapter {
  readonly slug = 'zarinpal';

  // ─────────────────────────────────────────────────────────────────────────
  // 1. createTransaction
  //
  // POST /payment/request.json
  // Sends payment details → receives authority + redirect URL.
  // ─────────────────────────────────────────────────────────────────────────
  async createTransaction(
    input: CreateTransactionInput,
    config: PaymentGatewayConfig,
  ): Promise<PaymentResult> {
    const { merchantId, sandbox, accessToken: _at } = resolveConfig(config);

    if (!merchantId) {
      throw new Error(
        '[ZarinPal] merchantId is not configured. ' +
        'Set ZARINPAL_MERCHANT_ID in .env or add it to the payment_gateways.config column.',
      );
    }

    const base = sandbox ? SAND_API : PROD_API;
    const startPay = sandbox ? SAND_STARTPAY : PROD_STARTPAY;

    // ── Normalise currency & amount ────────────────────────────────────────
    // We pass `currency` explicitly so ZarinPal renders the correct unit.
    // IRR = Rials (default), IRT = Tomans.
    const inputCurr = (input.currency || 'IRR').toUpperCase();
    const currency = ['IRT', 'TOMAN', 'TOMANS'].includes(inputCurr) ? 'IRT' : 'IRR';
    const amount = Math.round(input.amount);
    const minOk = currency === 'IRT' ? MIN_IRT : MIN_IRR;

    if (!Number.isFinite(amount) || amount < minOk) {
      throw new Error(
        `[ZarinPal] Amount ${amount} ${currency} below minimum (${minOk} ${currency})`,
      );
    }

    const description = (input.description || `Order ${input.orderId}`)
      .trim()
      .slice(0, MAX_DESC_LEN);

    // ── Core request body ─────────────────────────────────────────────────
    const body: Record<string, unknown> = {
      merchant_id: merchantId,
      amount,
      currency,
      callback_url: input.callbackUrl,
      description,
      metadata: {
        mobile: input.metadata?.mobile || undefined,
        email: input.metadata?.email || undefined,
        order_id: input.metadata?.orderNumber || input.orderId,
        // auto_verify=true (default) → ZarinPal verifies with the bank automatically
        // after a successful payment, even if our callback URL is never hit.
        // This is the SAFEST choice for enterprise e-commerce:
        //   - If the user closes the browser before returning → payment still secured
        //   - If our server crashes during callback → payment still secured
        //   - We still call verify ourselves → code=101 = idempotent success
        //     so we still record ref_id, card_pan, etc. in our DB
        // Set metadata.autoVerify=false only for flows where you need to
        // deliberately hold verification (e.g. escrow, T+1 settlement).
        auto_verify: input.metadata?.autoVerify ?? true,
      },
    };

    // ── Optional: restrict to a specific card (verified-card flows) ────────
    if (input.metadata?.cardPan) {
      (body.metadata as Record<string, unknown>).card_pan = input.metadata.cardPan;
    }

    // ── Optional: affiliate referral tracking ──────────────────────────────
    if (input.metadata?.referrerId) {
      body.referrer_id = input.metadata.referrerId;
    }

    // ── Optional: میان‌پی — itemised cart display on ZarinPal's page ────────
    // Pass metadata.cartData shaped as:
    //   {
    //     items: [{ item_name, item_amount, item_count, item_amount_sum }],
    //     added_costs: { tax?, payment?, transport? },
    //     deductions: { discount? }
    //   }
    if (input.metadata?.cartData) {
      body.cart_data = input.metadata.cartData;
    }

    // ── Optional: تسهیم درآمد — revenue split across multiple IBANs ─────────
    // Pass metadata.wages as [{ iban, amount, description }]
    if (Array.isArray(input.metadata?.wages) && (input.metadata!.wages as unknown[]).length > 0) {
      body.wages = input.metadata!.wages;
    }

    logger.info(
      `[ZarinPal] PaymentRequest orderId=${input.orderId} ` +
      `amount=${amount} ${currency} env=${sandbox ? 'SANDBOX ⚠️' : 'PROD'}`,
    );

    const res = await zpPost<ZpRequestData>(`${base}/request.json`, body, T_REQUEST);

    if (res.data?.code !== 100) {
      const code = res.data?.code;
      const msg = zpErr(code) || res.data?.message || 'unknown';
      const raw = JSON.stringify(res.errors ?? {});
      logger.error(`[ZarinPal] PaymentRequest FAILED code=${code}: ${msg} | errors=${raw}`);
      throw new Error(`ZarinPal [${code}]: ${msg}`);
    }

    const authority = res.data.authority;
    const redirectUrl = `${startPay}/${authority}`;

    logger.info(
      `[ZarinPal] PaymentRequest OK authority=${authority} ` +
      `fee=${res.data.fee} (${res.data.fee_type})`,
    );

    return {
      transactionId: authority,  // stored as gateway_tx_id by payment.service
      gatewayTxId: authority,
      redirectUrl,
      status: 'processing',
      raw: {
        authority,
        fee: res.data.fee,
        fee_type: res.data.fee_type,
        sandbox,
      },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 2. verifyTransaction
  //
  // POST /payment/verify.json
  // Must be called after callback — always, regardless of Status=OK|NOK.
  //
  // Security rules:
  //   • Never trust Status query-param from ZarinPal callback
  //   • Always read amount from OUR database
  //   • code=101 → already verified, return success (idempotent)
  // ─────────────────────────────────────────────────────────────────────────
  async verifyTransaction(
    input: VerifyInput,
    config: PaymentGatewayConfig,
  ): Promise<VerifyResult> {
    const { merchantId, sandbox } = resolveConfig(config);
    const base = sandbox ? SAND_API : PROD_API;

    // ZarinPal callback sends Authority (capital A) as a query-param.
    // Fall back to gatewayTxId (stored authority from createTransaction).
    const authority = String(
      input.callbackData?.Authority ??
      input.callbackData?.authority ??
      input.gatewayTxId ??
      '',
    ).trim();

    const callbackStatus = String(
      input.callbackData?.Status ??
      input.callbackData?.status ??
      '',
    ).toUpperCase();

    if (!authority) {
      logger.error('[ZarinPal] verifyTransaction: no authority available');
      return {
        status: 'failed',
        gatewayTxId: input.gatewayTxId,
        raw: { reason: 'missing_authority' },
      };
    }

    if (callbackStatus === 'NOK') {
      logger.warn(
        `[ZarinPal] Callback Status=NOK authority=${authority} — ` +
        'proceeding to verify anyway (never trust callback status)',
      );
    }

    // ── Load stored amount from DB ─────────────────────────────────────────
    // This is what we sent in request.json and is the source of truth.
    // ZarinPal rejects verify (code=-50) if amount doesn't match.
    const { db } = await import('../../../config/drizzle.js');
    const { sql } = await import('drizzle-orm');

    const txRow = await db.execute(sql`
      SELECT amount, currency
      FROM   payment_transactions
      WHERE  gateway_tx_id = ${authority}
      LIMIT  1
    `);

    if (txRow.rows.length === 0) {
      logger.error(`[ZarinPal] verifyTransaction: no local tx for authority=${authority}`);
      return {
        status: 'failed',
        gatewayTxId: authority,
        raw: { reason: 'local_tx_not_found', authority },
      };
    }

    const dbRow = txRow.rows[0] as Record<string, unknown>;
    const dbAmount = Math.round(Number(dbRow.amount));

    if (!Number.isFinite(dbAmount) || dbAmount <= 0) {
      logger.error(`[ZarinPal] verifyTransaction: invalid stored amount=${dbAmount}`);
      return {
        status: 'failed',
        gatewayTxId: authority,
        raw: { reason: 'invalid_stored_amount', dbAmount },
      };
    }

    logger.info(
      `[ZarinPal] Verifying authority=${authority} amount=${dbAmount} ` +
      `callback_status=${callbackStatus || 'N/A'}`,
    );

    const res = await zpPost<ZpVerifyData>(
      `${base}/verify.json`,
      { merchant_id: merchantId, amount: dbAmount, authority },
      T_VERIFY,
    );

    const code = res.data?.code;

    // ── Success: code=100 (first verify) or code=101 (already verified) ───
    if (code === 100 || code === 101) {
      const idempotent = code === 101;
      logger.info(
        `[ZarinPal] Verify ${idempotent ? 'IDEMPOTENT' : 'OK'} ` +
        `ref_id=${res.data.ref_id} authority=${authority}`,
      );

      return {
        status: 'success',
        gatewayTxId: authority,
        amount: Number(res.data.amount || dbRow.amount),
        raw: {
          code,
          ref_id: res.data.ref_id,
          card_pan: maskPan(res.data.card_pan),
          card_hash: res.data.card_hash || null,
          fee: res.data.fee,
          fee_type: res.data.fee_type,
          idempotent,
        },
      };
    }

    // ── Failure ────────────────────────────────────────────────────────────
    const errMsg = zpErr(code);
    logger.error(`[ZarinPal] Verify FAILED code=${code}: ${errMsg} authority=${authority}`);

    return {
      status: 'failed',
      gatewayTxId: authority,
      raw: { code, message: errMsg, errors: res.errors },
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 3. refundTransaction
  //
  // Tries reverse first (POST /payment/reverse.json — free, instant, ≤30 min).
  // If the window has passed, logs a clear error and instructs admin to use
  // the ZarinPal panel refund flow (requires session_id from ZarinPal,
  // which is different from authority — we don't store it today).
  // ─────────────────────────────────────────────────────────────────────────
  async refundTransaction(
    input: RefundInput,
    config: PaymentGatewayConfig,
  ): Promise<RefundResult> {
    // resolveConfig called inside _reverse
    const authority = input.gatewayTxId;

    // ── Check if we're inside the 30-min reverse window ───────────────────
    // We look up paid_at from our DB to decide whether reverse is viable.
    // If we can't determine, we still attempt it (ZarinPal returns -63 if expired).
    let withinWindow = true;
    try {
      const { db } = await import('../../../config/drizzle.js');
      const { sql } = await import('drizzle-orm');

      const paidRow = await db.execute(sql`
        SELECT paid_at FROM payment_transactions
        WHERE gateway_tx_id = ${authority}
        LIMIT 1
      `);

      if (paidRow.rows.length > 0) {
        const paidAt = (paidRow.rows[0] as any)?.paid_at;
        if (paidAt) {
          const elapsed = Date.now() - new Date(paidAt).getTime();
          withinWindow = elapsed < REVERSE_WINDOW_MS;
        }
      }
    } catch {
      // Non-critical — proceed with reverse attempt
    }

    if (!withinWindow) {
      logger.warn(
        `[ZarinPal] refundTransaction: authority=${authority} is outside ` +
        '30-min reverse window. Manual refund required via ZarinPal panel ' +
        '(Refunds → New Refund, requires session_id not stored locally).',
      );
      return {
        status: 'failed',
        raw: {
          reason: 'reverse_window_expired',
          hint: 'Use ZarinPal panel to issue a refund via CARD or PAYA method.',
          authority,
        },
      };
    }

    return this._reverse(authority, config);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 4. inquireTransaction
  //
  // POST /payment/inquiry.json
  // Returns current status WITHOUT verifying.
  // Use for status polling / dashboards only — NEVER as a substitute for verify.
  // ─────────────────────────────────────────────────────────────────────────
  async inquireTransaction(
    gatewayTxId: string,
    config: PaymentGatewayConfig,
  ): Promise<InquiryResult> {
    const { merchantId, sandbox } = resolveConfig(config);
    const base = sandbox ? SAND_API : PROD_API;

    try {
      const res = await zpPost<ZpInquiryData>(
        `${base}/inquiry.json`,
        { merchant_id: merchantId, authority: gatewayTxId },
        T_INQUIRY,
      );

      return {
        status: res.data?.status ?? 'UNKNOWN',
        code: res.data?.code ?? 0,
        message: res.data?.message ?? '',
      };
    } catch (err: any) {
      logger.error(`[ZarinPal] inquireTransaction failed authority=${gatewayTxId}: ${err.message}`);
      return { status: 'UNKNOWN', code: 0, message: err.message };
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 5. fetchUnverified
  //
  // POST /payment/unVerified.json
  // Returns up to 100 successful-but-unverified transactions.
  // Used by the reconciliation cron to pick up missed verifications.
  // ─────────────────────────────────────────────────────────────────────────
  async fetchUnverified(config: PaymentGatewayConfig): Promise<UnverifiedTransaction[]> {
    const { merchantId, sandbox } = resolveConfig(config);
    const base = sandbox ? SAND_API : PROD_API;

    try {
      const res = await zpPost<ZpUnverifiedData>(
        `${base}/unVerified.json`,
        { merchant_id: merchantId },
        T_UNVERIFIED,
      );

      // ZarinPal returns code as string "100" here (quirk in the API)
      if (String(res.data?.code) !== '100') {
        logger.warn(`[ZarinPal] fetchUnverified non-100 code=${res.data?.code}`);
        return [];
      }

      return (res.data?.authorities ?? []).map(a => ({
        authority: a.authority,
        amount: a.amount,
        date: a.date,
      }));
    } catch (err: any) {
      logger.error(`[ZarinPal] fetchUnverified failed: ${err.message}`);
      return [];
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 6. healthCheck
  //
  // Attempts unVerified endpoint with the configured merchant_id.
  // code=100 → gateway up and merchant_id valid.
  // Any HTTP 200 with a parseable body counts as "up" (even error codes
  // indicate the ZarinPal API is reachable).
  // ─────────────────────────────────────────────────────────────────────────
  async healthCheck(config: PaymentGatewayConfig): Promise<boolean> {
    const { merchantId, sandbox } = resolveConfig(config);
    if (!merchantId) return false;

    const base = sandbox ? SAND_API : PROD_API;

    try {
      const res = await zpPost<ZpUnverifiedData>(
        `${base}/unVerified.json`,
        { merchant_id: merchantId },
        T_HEALTHCHECK,
      );
      // code 100 → merchant valid; other codes → endpoint reachable
      return typeof res.data?.code !== 'undefined';
    } catch {
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Private: _reverse
  //
  // POST /payment/reverse.json
  // Instant bank reversal — only available within 30 minutes of payment.
  // Requires server IP to be whitelisted in ZarinPal panel (-62 otherwise).
  // ─────────────────────────────────────────────────────────────────────────
  private async _reverse(
    authority: string,
    config: PaymentGatewayConfig,
  ): Promise<RefundResult> {
    const { merchantId, sandbox } = resolveConfig(config);
    const base = sandbox ? SAND_API : PROD_API;

    logger.info(`[ZarinPal] Attempting reverse for authority=${authority}`);

    try {
      const res = await zpPost<ZpReverseData>(
        `${base}/reverse.json`,
        { merchant_id: merchantId, authority },
        T_REVERSE,
      );

      if (res.data?.code === 100) {
        logger.info(`[ZarinPal] Reverse OK authority=${authority}`);
        return {
          status: 'success',
          refundId: authority,
          raw: { method: 'reverse', code: 100, message: res.data.message },
        };
      }

      // Extract error code from either data or errors object
      const errObj = Array.isArray(res.errors)
        ? (res.errors[0] as any)
        : (res.errors as any);
      const errCode = errObj?.code ?? res.data?.code;
      const errMsg = zpErr(errCode) || res.data?.message || 'Reverse failed';

      logger.warn(`[ZarinPal] Reverse FAILED code=${errCode}: ${errMsg} authority=${authority}`);

      return {
        status: 'failed',
        raw: { method: 'reverse', code: errCode, message: errMsg },
      };
    } catch (err: any) {
      logger.error(`[ZarinPal] Reverse threw: ${err.message}`);
      return {
        status: 'failed',
        raw: { method: 'reverse', message: err.message },
      };
    }
  }
}
