/**
 * Server-side encryption for DM bodies (social_messages.body).
 *
 * KEY MODEL — PER-SENDER (one stable key per sender, never per message):
 *
 *   senderKey(senderId) = PBKDF2-SHA256(txn: master + senderId, salt: "sender", 100k)
 *   message ciphertext  = AES-256-GCM(senderKey, randomIV, AAD = `${sender}:${messageId}`)
 *
 * Rationale:
 * - PBKDF2 (100k iters, ~40-80ms of CPU) runs ONCE PER SENDER and is
 *   memoized in-process — never once per message. Deriving per message
 *   would melt the CPU on busy threads.
 * - Per-message uniqueness comes from the CSPRNG 96-bit IV + the AAD
 *   binding (sender: messageId), which prevents ciphertext cutting between
 *   messages of the same sender.
 * - The sender-scoped key means the Rust realtime service and any mirror
 *   reader must derive the SAME key: pass the SENDER's id (row.sender_id),
 *   never the viewer's id.
 *
 * This is server-side encryption-at-rest — the server can always decrypt.
 * It is labelled accordingly; do NOT advertise it as end-to-end.
 */

import crypto from 'crypto';
import { logger } from '../utils/logger.js';

const ENCRYPTION_ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;

// PBKDF2 cost — applied once per sender (cached), so per-message CPU is
// only IV + AES, microseconds.
const PBKDF2_ITERATIONS = 100_000;
const KEY_BYTES = 32;

// ── Sender-key memoization ────────────────────────────────────────────────
// Bounded LRU-ish cache: TTL 1h, max 5000 senders. Unbounded growth would
// be a memory DoS against the worker (attacker DMs many distinct senders).
const SENDER_KEY_TTL_MS = 60 * 60 * 1000;
const SENDER_KEY_MAX_ENTRIES = 5000;
const senderKeyCache = new Map<string, { key: Buffer; at: number }>();

function cacheEvictIfNeeded(): void {
  if (senderKeyCache.size < SENDER_KEY_MAX_ENTRIES) return;
  const now = Date.now();
  for (const [k, v] of senderKeyCache) {
    if (now - v.at > SENDER_KEY_TTL_MS) senderKeyCache.delete(k);
  }
  if (senderKeyCache.size >= SENDER_KEY_MAX_ENTRIES) {
    // Still full: drop the oldest entries (Map preserves insertion order).
    const toDrop = senderKeyCache.size - Math.floor(SENDER_KEY_MAX_ENTRIES * 0.75);
    let dropped = 0;
    for (const k of senderKeyCache.keys()) {
      senderKeyCache.delete(k);
      if (++dropped >= toDrop) break;
    }
  }
}

/** Test hook: clear the in-process sender-key cache. */
export function __clearSenderKeyCache(): void {
  senderKeyCache.clear();
}

/**
 * ONE key per sender. PBKDF2 once, then served from the in-process cache.
 * Exported so mirrors (Rust parity work, backfill jobs) reuse the same
 * derivation contract: PBKDF2-SHA256(masterSecret + senderId, "sender").
 */
export function deriveSenderKey(
  senderId: string,
  masterSecret: string = process.env.ENCRYPTION_MASTER_SECRET || '',
): Buffer {
  if (!masterSecret) {
    throw new Error('ENCRYPTION_MASTER_SECRET is not configured');
  }
  if (!senderId || typeof senderId !== 'string') {
    throw new Error('Sender id is required to derive a message key');
  }

  const cached = senderKeyCache.get(senderId);
  if (cached) {
    cached.at = Date.now();
    return cached.key;
  }

  const salt = Buffer.from('social-dm-sender-key-v1', 'utf8');
  const key = crypto.pbkdf2Sync(
    masterSecret + senderId,
    salt,
    PBKDF2_ITERATIONS,
    KEY_BYTES,
    'sha256',
  );

  cacheEvictIfNeeded();
  senderKeyCache.set(senderId, { key, at: Date.now() });
  return key;
}

interface EncryptedData {
  ciphertext: string; // hex
  iv: string;         // base64
  tag: string;        // base64
  /** Deprecated: keys are per-sender (salt-less). Kept as "" for row
   *  shape compatibility with earlier per-message drafts. */
  salt: string;
  algorithm: string;
}

interface DecryptedData {
  plaintext: string;
}

/**
 * Encrypt one DM body under the SENDER's key.
 * AAD binds (sender, messageId) so a ciphertext of one message can never
 * be replayed onto another message.
 */
export function encryptMessage(
  plaintext: string,
  senderId: string,
  messageId: string,
): EncryptedData {
  try {
    const key = deriveSenderKey(senderId);
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipher = crypto.createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
    cipher.setAAD(Buffer.from(`${senderId}:${messageId}`, 'utf8'));

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const tag = cipher.getAuthTag();

    return {
      ciphertext: encrypted,
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      salt: '',
      algorithm: ENCRYPTION_ALGORITHM,
    };
  } catch (error) {
    logger.error('[Encryption] Encrypt failed:', error);
    throw new Error('Message encryption failed');
  }
}

/**
 * Decrypt a DM body. senderId MUST be the message's SENDER id
 * (row.sender_id), not the viewer's — keys are per-sender.
 * FAIL-HARD: tampering or key mismatch throws, never falls back to the
 * stored payload.
 */
export function decryptMessage(
  encrypted: EncryptedData,
  senderId: string,
  messageId: string,
): DecryptedData {
  try {
    const key = deriveSenderKey(senderId);

    const iv = Buffer.from(encrypted.iv, 'base64');
    const tag = Buffer.from(encrypted.tag, 'base64');

    const decipher = crypto.createDecipheriv(ENCRYPTION_ALGORITHM, key, iv);
    decipher.setAuthTag(tag);
    decipher.setAAD(Buffer.from(`${senderId}:${messageId}`, 'utf8'));

    let decrypted = decipher.update(encrypted.ciphertext, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return { plaintext: decrypted };
  } catch (error) {
    logger.error('[Encryption] Decrypt failed:', error);
    throw new Error('Message decryption failed (tampering detected or invalid key)');
  }
}

/**
 * Integrity hash of a message body (HMAC). NOT an authentication mechanism —
 * the GCM tag above is the authenticator. Used only for audit/compare flows.
 */
export function hashMessageContent(content: string, userId: string): string {
  const secret = process.env.ENCRYPTION_MASTER_SECRET;
  if (!secret) {
    throw new Error('ENCRYPTION_MASTER_SECRET required for hashing');
  }
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(`${userId}:${content}`);
  return hmac.digest('hex');
}

/**
 * Verify a content hash (constant-time).
 */
export function verifyMessageHash(
  content: string,
  userId: string,
  expectedHash: string,
): boolean {
  const computed = hashMessageContent(content, userId);
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(expectedHash, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
