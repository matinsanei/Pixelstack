// Signed preview tokens — the ONLY preview credential in the system.
//
// Problem it solves: the old PREVIEW_SECRET lived in the Payload admin JS
// bundle (livePreview.ts baked it into the iframe URL). Any tenant-admin
// could extract it and preview ANY shop's drafts. Shared static secrets in
// browser code are not credentials — they're decoration.
//
// Model: HMAC-SHA256 over (tenantId | collection | slug | exp), keyed by
// PREVIEW_SIGNING_SECRET (server env only — payload-cms, web, custom-api).
// Minted server-side by payload-cms (/api/preview-go, authenticated +
// tenant-checked by Payload access control), verified by web (/api/preview)
// and custom-api (preview-auth middleware). Tampering with ANY field
// invalidates the signature. 10-minute TTL bounds replay.

import crypto from "crypto";

export const PREVIEW_TTL_SECONDS = 10 * 60;

/** Allowed preview collections — anything else is rejected before signing. */
export const PREVIEWABLE_COLLECTIONS = new Set([
  "pages",
  "product-pages",
  "category-pages",
  "posts",
  "information-pages",
]);

function signingSecret() {
  const s = process.env.PREVIEW_SIGNING_SECRET || "";
  if (!s) {
    throw new Error(
      "PREVIEW_SIGNING_SECRET not configured — preview unavailable. Set the same value on payload-cms, web and custom-api.",
    );
  }
  return s;
}

function canonical(tenantId, collection, slug, exp) {
  return `${tenantId}|${collection}|${slug}|${exp}`;
}

export function isPreviewableCollection(collection) {
  return PREVIEWABLE_COLLECTIONS.has(String(collection || ""));
}

/**
 * Mint a preview signature (payload-cms server side only).
 * @returns {{tenantId, collection, slug, exp, sig}}
 */
export function mintPreviewSignature(tenantId, collection, slug) {
  const t = String(tenantId || "").trim();
  const c = String(collection || "").trim();
  const s = String(slug || "").trim();
  if (!t) throw new Error("mintPreviewSignature: tenantId required");
  if (!isPreviewableCollection(c)) throw new Error(`mintPreviewSignature: collection '${c}' not previewable`);
  if (!s || s.length > 200) throw new Error("mintPreviewSignature: invalid slug");
  const exp = Math.floor(Date.now() / 1000) + PREVIEW_TTL_SECONDS;
  const sig = crypto
    .createHmac("sha256", signingSecret())
    .update(canonical(t, c, s, exp))
    .digest("hex");
  return { tenantId: t, collection: c, slug: s, exp, sig };
}

/**
 * Verify a preview signature (web + custom-api). Throws on ANY failure
 * (fail-closed: no preview without a valid signature, no exceptions).
 */
export function verifyPreviewSignature({ tenantId, collection, slug, exp, sig }) {
  const t = String(tenantId || "").trim();
  const c = String(collection || "").trim();
  const s = String(slug || "").trim();
  const e = Number(exp);
  const provided = String(sig || "").trim();
  if (!t || !c || !s || !provided) throw new Error("Invalid preview signature");
  if (!isPreviewableCollection(c)) throw new Error("Invalid preview signature");
  if (!Number.isFinite(e) || e * 1000 < Date.now()) throw new Error("Preview link expired");
  // Bound clock-skew abuse: exp must be within TTL of now (minted recently).
  if (e * 1000 - Date.now() > (PREVIEW_TTL_SECONDS + 60) * 1000) {
    throw new Error("Invalid preview signature");
  }
  const expected = crypto
    .createHmac("sha256", signingSecret())
    .update(canonical(t, c, s, e))
    .digest("hex");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(/^[0-9a-f]{64}$/i.test(provided) ? provided : "0".repeat(64), "hex");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error("Invalid preview signature");
  }
  return { tenantId: t, collection: c, slug: s, exp: e };
}
