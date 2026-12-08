// src/services/shop-secrets.service.ts
//
// Hub secrets manager (Phase-2): per-shop env/secrets set FROM the hub UI,
// never hardcoded, never in git.
//
// Security model (documented tradeoff — no Vault on this box):
//   - Values are AES-256-GCM encrypted with HUB_SECRETS_KEY (env-only) BEFORE
//     Postgres. A DB dump / replica / backup alone reveals NOTHING.
//   - The master key lives ONLY in server env (and the operator's backup).
//     Compromise requires BOTH the database AND the server env.
//   - Reads are scoped (platform admin → any shop; shop staff → own shop,
//     enforced in ROUTES, not here) and EVERY access (set/get/reveal/rotate/
//     delete) is appended to secret_audit: who, what shop, what key, when.
//   - Plaintext values are NEVER logged. Errors name the key, never the value.
//
// Master-key ops: generate with `openssl rand -hex 32` (64 hex chars).
// Rotation: rotateMasterKey() re-encrypts every row in one pass.

import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { shopSecrets, secretAudit } from "../db/schema.js";
import { logger } from "../utils/logger.js";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;

/** Shop env key allowlist: UPPER_SNAKE, 2–128 chars. */
export function validateSecretKey(raw: unknown): string {
  const key = String(raw || "").trim();
  if (!/^[A-Z][A-Z0-9_]{1,127}$/.test(key)) {
    throw new Error(
      "Invalid secret key: UPPER_SNAKE_CASE, 2-128 chars (e.g. ZARINPAL_MERCHANT_ID).",
    );
  }
  return key;
}

function masterKey(): Buffer {
  const raw = (process.env.HUB_SECRETS_KEY || "").trim();
  if (!raw) {
    throw new Error(
      "HUB_SECRETS_KEY is not set — generate one (openssl rand -hex 32), " +
        "put it in server env + offline backup, then restart the API.",
    );
  }
  // Accept 64-hex or 44-base64; reject everything else LOUDLY (a short key
  // would silently downgrade to AES-128 or fail open — never).
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  if (/^[A-Za-z0-9+/]{43}=$/.test(raw)) return Buffer.from(raw, "base64");
  throw new Error(
    "HUB_SECRETS_KEY must be 64 hex chars (openssl rand -hex 32) or base64 of 32 bytes.",
  );
}

/** Exposed for tests. Production callers go through set/get (audited). */
export function encryptValue(plaintext: string, key?: Buffer): { iv: string; ciphertext: string; tag: string } {
  const k = key ?? masterKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, k, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return {
    iv: iv.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
}

/** Exposed for tests. Throws on tamper (GCM auth) — never returns garbage. */
export function decryptValue(
  parts: { iv: string; ciphertext: string; tag: string },
  key?: Buffer,
): string {
  const k = key ?? masterKey();
  const decipher = crypto.createDecipheriv(ALGO, k, Buffer.from(parts.iv, "base64"));
  decipher.setAuthTag(Buffer.from(parts.tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(parts.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

async function audit(shopId: string, actorUserId: string | null, action: string, key: string): Promise<void> {
  try {
    await db.insert(secretAudit).values({ shopId, actorUserId: actorUserId ?? null, action, key });
  } catch (error: any) {
    // Audit failure must NEVER block the operation — but it must SCREAM.
    logger.error(`[Secrets] AUDIT WRITE FAILED shop=${shopId} action=${action} key=${key}: ${error?.message || error}`);
  }
}

export interface SecretMeta {
  key: string;
  version: number;
  updatedAt: Date | null;
}

/** List key NAMES only — values never leave the vault except via reveal(). */
export async function listSecrets(shopId: string): Promise<SecretMeta[]> {
  const rows = await db
    .select({ key: shopSecrets.key, version: shopSecrets.version, updatedAt: shopSecrets.updatedAt })
    .from(shopSecrets)
    .where(eq(shopSecrets.shopId, shopId));
  return rows;
}

/** Decrypt one value (audited as 'reveal'). */
export async function revealSecret(
  shopId: string,
  rawKey: string,
  actorUserId: string | null,
): Promise<string> {
  const key = validateSecretKey(rawKey);
  const [row] = await db
    .select()
    .from(shopSecrets)
    .where(and(eq(shopSecrets.shopId, shopId), eq(shopSecrets.key, key)))
    .limit(1);
  if (!row) throw new Error(`Secret '${key}' not found for shop '${shopId}'.`);
  await audit(shopId, actorUserId, "reveal", key);
  return decryptValue({ iv: row.iv, ciphertext: row.ciphertext, tag: row.tag });
}

/** Create or overwrite (version++). Value length capped at 8KB. */
export async function setSecret(
  shopId: string,
  rawKey: string,
  value: string,
  actorUserId: string | null,
): Promise<{ key: string; version: number }> {
  const key = validateSecretKey(rawKey);
  if (typeof value !== "string" || value.length === 0 || value.length > 8192) {
    throw new Error("Secret value must be 1-8192 chars.");
  }
  const enc = encryptValue(value);
  const [existing] = await db
    .select({ version: shopSecrets.version })
    .from(shopSecrets)
    .where(and(eq(shopSecrets.shopId, shopId), eq(shopSecrets.key, key)))
    .limit(1);
  const version = (existing?.version ?? 0) + 1;
  await db
    .insert(shopSecrets)
    .values({ shopId, key, ...enc, version })
    .onConflictDoUpdate({
      target: [shopSecrets.shopId, shopSecrets.key],
      set: { ...enc, version, updatedAt: new Date() },
    });
  await audit(shopId, actorUserId, existing ? "update" : "create", key);
  logger.info(`[Secrets] ${existing ? "Updated" : "Created"} '${key}' for shop '${shopId}' (v${version})`);
  return { key, version };
}

export async function deleteSecret(
  shopId: string,
  rawKey: string,
  actorUserId: string | null,
): Promise<void> {
  const key = validateSecretKey(rawKey);
  await db
    .delete(shopSecrets)
    .where(and(eq(shopSecrets.shopId, shopId), eq(shopSecrets.key, key)));
  await audit(shopId, actorUserId, "delete", key);
}

/**
 * Master-key rotation: re-encrypts EVERY row with the new key.
 * Operator flow: set HUB_SECRETS_KEY_NEW=<new>, call once (platform-only),
 * then replace HUB_SECRETS_KEY with the new value + restart.
 * Old key is passed explicitly — never read from env twice by accident.
 */
export async function rotateMasterKey(
  oldKeyHex: string,
  newKeyHex: string,
  actorUserId: string | null,
): Promise<{ rotated: number }> {
  const parse = (raw: string, label: string): Buffer => {
    if (!/^[0-9a-fA-F]{64}$/.test((raw || "").trim())) {
      throw new Error(`${label} must be 64 hex chars (openssl rand -hex 32).`);
    }
    return Buffer.from(raw.trim(), "hex");
  };
  const oldK = parse(oldKeyHex, "Old key");
  const newK = parse(newKeyHex, "New key");
  const rows = await db
    .select()
    .from(shopSecrets);
  let rotated = 0;
  for (const row of rows) {
    const plaintext = decryptValue({ iv: row.iv, ciphertext: row.ciphertext, tag: row.tag }, oldK);
    const enc = encryptValue(plaintext, newK);
    await db
      .update(shopSecrets)
      .set({ ...enc, version: row.version + 1, updatedAt: new Date() })
      .where(eq(shopSecrets.id, row.id));
    rotated += 1;
  }
  try {
    await db.insert(secretAudit).values({
      shopId: "*",
      actorUserId: actorUserId ?? null,
      action: "master-rotate",
      key: `* (${rotated} rows)`,
    });
  } catch { /* audit best-effort (see audit()) */ }
  logger.info(`[Secrets] Master key rotated across ${rotated} rows by ${actorUserId ?? "system"}`);
  return { rotated };
}
