// Secrets manager units: crypto envelope + key validation + step lists.
// No DB, no network — encrypt/decrypt take explicit keys in tests.
import { describe, it, expect, afterEach } from "vitest";
import crypto from "crypto";
import {
  decryptValue,
  encryptValue,
  validateSecretKey,
} from "../services/shop-secrets.service.js";
import { stepsFor } from "../services/provision-engine.service.js";

const KEY_A = crypto.randomBytes(32);
const KEY_B = crypto.randomBytes(32);

describe("secret key validation", () => {
  it("accepts UPPER_SNAKE", () => {
    expect(validateSecretKey("ZARINPAL_MERCHANT_ID")).toBe("ZARINPAL_MERCHANT_ID");
    expect(validateSecretKey("  SALEOR_TOKEN  ")).toBe("SALEOR_TOKEN");
  });
  it("rejects junk", () => {
    for (const bad of ["", "a", "lower", "has space", "semi;colon", "9LIVES", "x".repeat(129), null, undefined]) {
      expect(() => validateSecretKey(bad)).toThrow();
    }
  });
});

describe("AES-256-GCM envelope", () => {
  it("round-trips (incl. unicode + empty-ish)", () => {
    for (const v of ["s3cr3t!", "توکن فارسی 🔑", "x".repeat(8192)]) {
      const enc = encryptValue(v, KEY_A);
      expect(decryptValue(enc, KEY_A)).toBe(v);
    }
    // Random IV: same plaintext → different ciphertext.
    const a = encryptValue("same", KEY_A);
    const b = encryptValue("same", KEY_A);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it("wrong key fails closed (GCM auth — never garbage)", () => {
    const enc = encryptValue("vault", KEY_A);
    expect(() => decryptValue(enc, KEY_B)).toThrow();
  });

  it("tampered ciphertext/tag fails closed", () => {
    const enc = encryptValue("vault", KEY_A);
    const flip = (b64: string) => {
      const buf = Buffer.from(b64, "base64");
      buf[0] = buf[0]! ^ 0xff;
      return buf.toString("base64");
    };
    expect(() => decryptValue({ ...enc, ciphertext: flip(enc.ciphertext) }, KEY_A)).toThrow();
    expect(() => decryptValue({ ...enc, tag: flip(enc.tag) }, KEY_A)).toThrow();
  });
});

describe("master key loading", () => {
  const OLD = process.env.HUB_SECRETS_KEY;
  afterEach(() => {
    if (OLD === undefined) delete process.env.HUB_SECRETS_KEY;
    else process.env.HUB_SECRETS_KEY = OLD;
  });

  it("accepts 64-hex and round-trips through env", async () => {
    process.env.HUB_SECRETS_KEY = crypto.randomBytes(32).toString("hex");
    const enc = encryptValue("env-key-works");
    expect(decryptValue(enc)).toBe("env-key-works");
  });

  it("refuses missing / short / malformed keys loudly", () => {
    delete process.env.HUB_SECRETS_KEY;
    expect(() => encryptValue("x")).toThrow(/HUB_SECRETS_KEY is not set/);
    process.env.HUB_SECRETS_KEY = "short";
    expect(() => encryptValue("x")).toThrow(/64 hex/);
    process.env.HUB_SECRETS_KEY = "z".repeat(64);
    expect(() => encryptValue("x")).toThrow(/64 hex/);
  });
});

describe("provisioning step lists", () => {
  it("shop kind has commerce steps incl. manual channel/token/webhook", () => {
    const ids = stepsFor("shop").map((s) => s.id);
    expect(ids).toEqual([
      "requirements", "precheck", "dns", "node",
      "channel", "admin-token", "webhook", "tls", "cms-access", "finalize",
    ]);
    for (const m of ["channel", "admin-token", "webhook"]) {
      const st = stepsFor("shop").find((s) => s.id === m)!;
      expect(st.mode).toBe("manual");
      expect(st.manualNote).toBeTruthy();
    }
  });

  it("pages kind skips commerce (no worker/channel/token)", () => {
    const ids = stepsFor("pages").map((s) => s.id);
    expect(ids).toEqual(["requirements", "precheck", "dns", "site", "tls", "cms-access", "finalize"]);
  });

  it("unknown kind falls back to shop", () => {
    expect(stepsFor("weird").map((s) => s.id)).toContain("node");
  });
});
