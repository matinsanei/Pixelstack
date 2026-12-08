// Signed preview tokens: mint → verify round-trip, tamper rejection,
// expiry, collection allow-list. The security property under test: a shop
// owner can NEVER forge a preview for another tenant's documents.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isPreviewableCollection,
  mintPreviewSignature,
  verifyPreviewSignature,
  PREVIEW_TTL_SECONDS,
} from "../utils/preview-signature.js";

describe("preview-signature (HMAC tenant-bound preview)", () => {
  const OLD_ENV = { ...process.env };
  beforeEach(() => {
    process.env.PREVIEW_SIGNING_SECRET = "test-signing-secret-123";
  });
  afterEach(() => {
    process.env = { ...OLD_ENV };
  });

  it("mints and verifies a round-trip", () => {
    const minted = mintPreviewSignature("42", "pages", "home");
    expect(minted.sig).toMatch(/^[0-9a-f]{64}$/);
    const verified = verifyPreviewSignature(minted);
    expect(verified).toMatchObject({ tenantId: "42", collection: "pages", slug: "home" });
  });

  it("rejects a swapped tenant (cross-shop preview forgery)", () => {
    const minted = mintPreviewSignature("42", "pages", "home");
    expect(() =>
      verifyPreviewSignature({ ...minted, tenantId: "43" }),
    ).toThrow("Invalid preview signature");
  });

  it("rejects a swapped slug or collection", () => {
    const minted = mintPreviewSignature("42", "pages", "home");
    expect(() => verifyPreviewSignature({ ...minted, slug: "about" })).toThrow();
    expect(() => verifyPreviewSignature({ ...minted, collection: "posts" })).toThrow();
  });

  it("rejects expired and far-future exp", () => {
    const minted = mintPreviewSignature("42", "pages", "home");
    const past = Math.floor(Date.now() / 1000) - 60;
    expect(() => verifyPreviewSignature({ ...minted, exp: past, sig: minted.sig })).toThrow(
      "expired",
    );
    const far = Math.floor(Date.now() / 1000) + PREVIEW_TTL_SECONDS + 3600;
    expect(() => verifyPreviewSignature({ ...minted, exp: far, sig: minted.sig })).toThrow(
      "Invalid preview signature",
    );
  });

  it("rejects malformed signatures (timing-safe path)", () => {
    const minted = mintPreviewSignature("42", "pages", "home");
    expect(() => verifyPreviewSignature({ ...minted, sig: "not-hex" })).toThrow();
    expect(() => verifyPreviewSignature({ ...minted, sig: "" })).toThrow();
  });

  it("refuses to mint non-previewable collections or bad slugs", () => {
    expect(() => mintPreviewSignature("42", "users", "home")).toThrow();
    expect(() => mintPreviewSignature("", "pages", "home")).toThrow();
    expect(() => mintPreviewSignature("42", "pages", "")).toThrow();
  });

  it("fails closed without a signing secret", () => {
    delete process.env.PREVIEW_SIGNING_SECRET;
    expect(() => mintPreviewSignature("42", "pages", "home")).toThrow(
      "PREVIEW_SIGNING_SECRET",
    );
  });

  it("allow-lists exactly the layout-bearing collections", () => {
    for (const c of ["pages", "product-pages", "category-pages", "posts", "information-pages"]) {
      expect(isPreviewableCollection(c)).toBe(true);
    }
    expect(isPreviewableCollection("users")).toBe(false);
    expect(isPreviewableCollection("tenants")).toBe(false);
  });
});
