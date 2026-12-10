import crypto from 'crypto';
import { describe, it, expect } from 'vitest';
import { verifyWebhookSignatureAndTimestamp } from '../services/payment/payment.utils.js';

describe('verifyWebhookSignatureAndTimestamp (Issue #58)', () => {
  const secret = 'test-webhook-secret-key-12345';
  const payload = JSON.stringify({ txId: 'tx-123', status: 'success' });

  it('rejects when webhook secret is empty (fail-closed)', () => {
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');
    const res = verifyWebhookSignatureAndTimestamp(
      { 'x-webhook-signature': sig, 'x-webhook-timestamp': ts },
      payload,
      '',
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('webhook_secret_not_configured');
  });

  it('rejects missing signature header', () => {
    const ts = Math.floor(Date.now() / 1000).toString();
    const res = verifyWebhookSignatureAndTimestamp({ 'x-webhook-timestamp': ts }, payload, secret);
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('missing_signature');
  });

  it('rejects missing timestamp header', () => {
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const res = verifyWebhookSignatureAndTimestamp({ 'x-webhook-signature': sig }, payload, secret);
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('missing_timestamp');
  });

  it('rejects expired timestamp (replay protection)', () => {
    const staleTs = (Math.floor(Date.now() / 1000) - 600).toString();
    const sig = crypto.createHmac('sha256', secret).update(`${staleTs}.${payload}`).digest('hex');
    const res = verifyWebhookSignatureAndTimestamp(
      { 'x-webhook-signature': sig, 'x-webhook-timestamp': staleTs },
      payload,
      secret,
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('timestamp_expired');
  });

  it('rejects tampered payload', () => {
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');
    const res = verifyWebhookSignatureAndTimestamp(
      { 'x-webhook-signature': sig, 'x-webhook-timestamp': ts },
      JSON.stringify({ txId: 'tx-123', status: 'tampered' }),
      secret,
    );
    expect(res.valid).toBe(false);
    expect(res.reason).toBe('invalid_signature');
  });

  it('accepts valid timestamped HMAC-SHA256 signature and sha256= prefix', () => {
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = crypto.createHmac('sha256', secret).update(`${ts}.${payload}`).digest('hex');

    expect(
      verifyWebhookSignatureAndTimestamp(
        { 'x-webhook-signature': sig, 'x-webhook-timestamp': ts },
        payload,
        secret,
      ),
    ).toEqual({ valid: true });

    expect(
      verifyWebhookSignatureAndTimestamp(
        { 'x-hub-signature-256': `sha256=${sig}`, 'x-timestamp': ts },
        payload,
        secret,
      ),
    ).toEqual({ valid: true });
  });
});
