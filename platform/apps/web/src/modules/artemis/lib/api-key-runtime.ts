/**
 * @fileoverview Runtime resolution of the Artemis internal service key.
 *
 * Priority:
 *   1. Rotated key file shared with artemis-api (ARTEMIS_API_KEY_FILE,
 *      default /run/artemis/rotation/web-api-key) — artemis regenerates this
 *      periodically and there is NO .env management; mtime-cached so each
 *      rotation is picked up without a container restart.
 *   2. Legacy static env ARTEMIS_API_KEY (bootstrap convenience / local dev).
 *   3. 'web-service-key' dev default (never valid against production DB).
 */

import { readFileSync, statSync } from 'fs';

const KEY_FILE = process.env.ARTEMIS_API_KEY_FILE || '/run/artemis/rotation/web-api-key';

let cachedKey: string | null = null;
let cachedMtime = 0;

export function getArtemisApiKey(): string {
  try {
    const st = statSync(KEY_FILE);
    if (st.mtimeMs !== cachedMtime) {
      cachedKey = readFileSync(KEY_FILE, 'utf8').trim() || null;
      cachedMtime = st.mtimeMs;
    }
    if (cachedKey) return cachedKey;
  } catch {
    // File not present (local dev / not yet rotated) — fall through.
  }
  return process.env.ARTEMIS_API_KEY || 'web-service-key';
}
