/**
 * @fileoverview Vault crypto — AES-256-GCM for BYOK secrets + sha256 token hashing
 * @module services/vault-crypto.service
 *
 * Encryption key: scrypt(VAULT_MASTER_SECRET || JWT_SECRET, 'artemis-byok-v1').
 * In production the secret arrives via compose env (see VAULT_MASTER_SECRET).
 * WARNING: rotating the secret makes previously stored keys undecryptable.
 */

import { scryptSync, randomBytes, createCipheriv, createDecipheriv, createHash } from 'crypto';
import { logger } from '../config/logger.js';

const ALGO = 'aes-256-gcm';
const SALT = 'artemis-byok-v1';

function getMasterKey(): Buffer {
  const secret =
    (process.env.VAULT_MASTER_SECRET || process.env.JWT_SECRET || process.env.HUB_SSO_SECRET || '')
      .trim();
  if (secret.length < 32) {
    logger.error(
      'Vault master secret missing: set VAULT_MASTER_SECRET (min 32 chars) in the service env. ' +
        'JWT_SECRET / HUB_SSO_SECRET are accepted fallbacks. Without it, BYOK storage is disabled.',
    );
    throw new Error(
      'Key vault is not configured on the server (VAULT_MASTER_SECRET missing). ' +
        'Contact the platform admin.',
    );
  }
  return scryptSync(secret, SALT, 32);
}

/**
 * Encrypt a plaintext API key. Returns "iv:authTag:ciphertext" (hex).
 */
export function encryptSecret(plaintext: string): string {
  const key = getMasterKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

/**
 * Decrypt a value produced by encryptSecret. Throws on tamper/wrong key.
 */
export function decryptSecret(payload: string): string {
  const key = getMasterKey();
  const [ivHex, tagHex, dataHex] = payload.split(':');
  if (!ivHex || !tagHex || !dataHex) throw new Error('Malformed vault payload');
  const decipher = createDecipheriv(ALGO, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}

/**
 * One-way hash for bearer tokens (MCP tokens, deploy tokens in DB).
 */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Short non-sensitive hint for UI display (e.g. "••4821").
 */
export function keyHint(rawKey: string): string {
  const tail = rawKey.trim().slice(-4);
  return `••${tail}`;
}

/**
 * Redact anything key-like from objects before logging.
 */
export function redactSecrets<T>(value: T): T {
  try {
    const text = JSON.stringify(value);
    const redacted = text
      .replace(/sk-[A-Za-z0-9-_]{8,}/g, 'sk-***REDACTED***')
      .replace(/sk-ant-[A-Za-z0-9-_]{8,}/g, 'sk-ant-***REDACTED***')
      .replace(/AIza[A-Za-z0-9-_]{8,}/g, 'AIza***REDACTED***')
      .replace(/"apiKey"\s*:\s*"[^"]+"/g, '"apiKey":"***REDACTED***"')
      .replace(/"authorization"\s*:\s*"[^"]+"/gi, '"authorization":"***REDACTED***"');
    return JSON.parse(redacted);
  } catch {
    return value;
  }
}

export const vaultCrypto = { encryptSecret, decryptSecret, hashToken, keyHint, redactSecrets };
logger.debug('Vault crypto module loaded (AES-256-GCM)');
