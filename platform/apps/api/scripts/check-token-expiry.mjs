#!/usr/bin/env node
/**
 * Token rotation & expiry checker — enterprise diagnostics
 * - Logs in with email+password
 * - Every --interval seconds checks:
 *   1) access token expiry (local JWT decode)
 *   2) liveness via GET /api/auth/me (Bearer accessToken)
 *   3) refresh rotation via POST /api/auth/refresh (cookie) — detects reuse-revoke bug
 *
 * Usage:
 *   node scripts/check-token-expiry.mjs --email you@example.com --password 'secret' [--base https://api.ghaemplast.com] [--interval 30]
 *   BASE_URL / AUTH_EMAIL / AUTH_PASSWORD env vars also work.
 */

const args = process.argv.slice(2);
function getArg(name, def = undefined) {
  const i = args.indexOf(`--${name}`);
  if (i !== -1) return args[i + 1];
  const eq = args.find((a) => a.startsWith(`--${name}=`));
  if (eq) return eq.split("=").slice(1).join("=");
  return process.env[name.toUpperCase()] ?? def;
}

const BASE = (getArg("base", process.env.BASE_URL || "https://api.ghaemplast.com")).replace(/\/$/, "");
const EMAIL = getArg("email", process.env.AUTH_EMAIL);
const PASSWORD = getArg("password", process.env.AUTH_PASSWORD);
const INTERVAL_S = parseInt(getArg("interval", "30"), 10);
const MAX_TICKS = parseInt(getArg("ticks", "0"), 10); // 0 = infinite

if (!EMAIL || !PASSWORD) {
  console.error("Usage: node check-token-expiry.mjs --email <email> --password <pass> [--base https://api.ghaemplast.com] [--interval 30] [--ticks 40]");
  process.exit(1);
}

// ---- helpers ----
function decodeJwt(token) {
  try {
    const p = token.split(".")[1];
    const json = Buffer.from(p.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString();
    return JSON.parse(json);
  } catch { return null; }
}
function fmtExp(exp) {
  if (!exp) return "?";
  const d = new Date(exp * 1000);
  const remain = Math.round((d.getTime() - Date.now()) / 1000);
  return `${d.toISOString()} (in ${remain}s)`;
}
let cookieJar = "";
function storeCookies(res) {
  const set = res.headers.getSetCookie?.() ?? [];
  // also try raw header for undici
  if (set.length === 0) {
    const raw = res.headers.get("set-cookie");
    if (raw) set.push(raw);
  }
  for (const c of set) {
    const kv = c.split(";")[0];
    if (kv.startsWith("refreshToken=") || kv.startsWith("accessToken=")) {
      // naive jar: keep last value per name
      const name = kv.split("=")[0];
      cookieJar = cookieJar
        .split("; ")
        .filter((x) => x && !x.startsWith(name + "="))
        .concat([kv])
        .join("; ");
    }
  }
}
function cookieHeader() { return cookieJar; }

let accessToken = "";
let tick = 0;
const startedAt = Date.now();

async function login() {
  console.log(`\n[login] POST ${BASE}/api/auth/login as ${EMAIL}`);
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  storeCookies(res);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`[login] FAILED ${res.status}`, body);
    process.exit(2);
  }
  accessToken = body.accessToken || "";
  const dec = decodeJwt(accessToken);
  console.log(`[login] OK — access exp: ${fmtExp(dec?.exp)} sid=${dec?.sid} roles=${dec?.roles}`);
  console.log(`[login] cookies: ${cookieJar.slice(0, 80)}...`);
  if (!accessToken) console.warn("[login] WARNING: no accessToken in body — check API");
}

async function checkOnce() {
  tick++;
  const elapsed = Math.round((Date.now() - startedAt) / 1000);
  const dec = decodeJwt(accessToken);
  const expStr = fmtExp(dec?.exp);
  const sid = dec?.sid ?? "?";

  console.log(`\n── tick #${tick}  t+${elapsed}s  sid=${sid}  exp=${expStr} ──`);

  // 1) /me with current access token
  let meOk = false, meStatus = 0, meBody = "";
  try {
    const r = await fetch(`${BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    meStatus = r.status;
    meBody = await r.text().then((t) => t.slice(0, 200));
    meOk = r.ok;
  } catch (e) { meBody = String(e); }
  console.log(`  [me]      ${meOk ? "OK" : "FAIL"} ${meStatus} ${meBody.slice(0, 120)}`);

  // 2) refresh rotation — capture old refresh for reuse test
  const oldCookie = cookieHeader();
  let refOk = false, refStatus = 0, refBody = {}, newAccessDec = null;
  try {
    const r = await fetch(`${BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { Cookie: oldCookie },
    });
    refStatus = r.status;
    storeCookies(r);
    refBody = await r.json().catch(() => ({}));
    if (r.ok && refBody.accessToken) {
      refOk = true;
      accessToken = refBody.accessToken;
      newAccessDec = decodeJwt(accessToken);
      console.log(`  [refresh] OK ${refStatus} — new access exp: ${fmtExp(newAccessDec?.exp)} newSid=${newAccessDec?.sid}`);
      if (newAccessDec?.sid !== sid) console.warn(`  [refresh] sid changed! old=${sid} new=${newAccessDec?.sid}`);
    } else {
      console.log(`  [refresh] FAIL ${refStatus} ${JSON.stringify(refBody).slice(0, 200)}`);
      if (refStatus === 401) console.error("  [refresh] 401 — session revoked/expired. This is the logout bug.");
      if (refStatus === 429) console.error("  [refresh] 429 — rate limit hit (30/h). Session was revoked by rate-limit path.");
    }
  } catch (e) { console.log(`  [refresh] ERROR ${e}`); }

  // 3) reuse detection: immediately try old refresh cookie again (should fail with revocation if rotation was strict)
  // This reproduces the concurrent-refresh logout bug — two tabs refreshing at same time.
  if (refOk) {
    try {
      const r2 = await fetch(`${BASE}/api/auth/refresh`, {
        method: "POST",
        headers: { Cookie: oldCookie },
      });
      const b2 = await r2.json().catch(() => ({}));
      if (r2.ok) {
        console.warn(`  [reuse] UNEXPECTED OK ${r2.status} — old refresh still valid (no rotation enforcement)`);
      } else {
        console.log(`  [reuse] expected fail ${r2.status} ${JSON.stringify(b2).slice(0, 160)} — rotation enforced (good, but concurrent callers will be logged out)`);
      }
    } catch (e) { console.log(`  [reuse] error ${e}`); }
  }

  if (!refOk && !meOk) {
    console.error(`\n[ALERT] Both /me and /refresh failed at tick #${tick} — user is logged out. Check server logs for "Refresh token mismatch" or "Session expired".`);
  }
}

await login();
await checkOnce();
if (MAX_TICKS && tick >= MAX_TICKS) process.exit(0);
const iv = setInterval(async () => {
  await checkOnce();
  if (MAX_TICKS && tick >= MAX_TICKS) { clearInterval(iv); process.exit(0); }
}, INTERVAL_S * 1000);

console.log(`\n[watch] polling every ${INTERVAL_S}s — Ctrl+C to stop — base=${BASE}`);
