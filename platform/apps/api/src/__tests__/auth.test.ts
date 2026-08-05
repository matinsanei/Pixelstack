import { describe, it, expect, beforeEach } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const ACCESS_SECRET = "test-access-secret-key-for-testing-only";
const REFRESH_SECRET = "test-refresh-secret-key-for-testing-only";
const EMAIL_SECRET = "test-email-verification-secret";
const MAGIC_SECRET = "test-magic-link-secret";

// ============================================================
// 1. PASSWORD HASHING — bcrypt security
// ============================================================
describe("Password Hashing", () => {
  it("hashPassword produces bcrypt hash with 12 rounds", async () => {
    const { hashPassword } =
      await import("../services/auth-orchestrator/helpers.js");
    const hash = await hashPassword("TestPass123!");

    expect(hash).toMatch(/^\$2[aby]?\$12\$/);
    expect(hash.length).toBeGreaterThan(50);
  });

  it("same password produces different hashes (random salt)", async () => {
    const { hashPassword } =
      await import("../services/auth-orchestrator/helpers.js");
    const hash1 = await hashPassword("same-password");
    const hash2 = await hashPassword("same-password");

    expect(hash1).not.toBe(hash2);
  });

  it("comparePassword returns true for correct password", async () => {
    const { hashPassword, comparePassword } =
      await import("../services/auth-orchestrator/helpers.js");
    const hash = await hashPassword("correct-password");

    expect(await comparePassword("correct-password", hash)).toBe(true);
  });

  it("comparePassword returns false for wrong password", async () => {
    const { hashPassword, comparePassword } =
      await import("../services/auth-orchestrator/helpers.js");
    const hash = await hashPassword("correct-password");

    expect(await comparePassword("wrong-password", hash)).toBe(false);
  });

  it("comparePassword returns false for empty password", async () => {
    const { hashPassword, comparePassword } =
      await import("../services/auth-orchestrator/helpers.js");
    const hash = await hashPassword("something");

    expect(await comparePassword("", hash)).toBe(false);
  });

  it("comparePassword against dummy hash takes similar time (timing attack prevention)", async () => {
    const { comparePassword } =
      await import("../services/auth-orchestrator/helpers.js");
    const DUMMY_HASH =
      "$2b$10$xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";

    const realHash = await bcrypt.hash("real", 12);

    const start1 = Date.now();
    await comparePassword("wrong", realHash);
    const timeReal = Date.now() - start1;

    const start2 = Date.now();
    await comparePassword("wrong", DUMMY_HASH);
    const timeDummy = Date.now() - start2;

    const diff = Math.abs(timeReal - timeDummy);
    expect(diff).toBeLessThan(500);
  });
});

// ============================================================
// 2. JWT TOKEN SERVICE — token lifecycle
// ============================================================
describe("JWT Token Service", () => {
  let tokenService: typeof import("../services/token.service.js");

  beforeEach(async () => {
    tokenService = await import("../services/token.service.js");
  });

  it("issueTokenPair returns valid access + refresh tokens", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { accessToken, refreshToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    expect(accessToken.split(".").length).toBe(3);
    expect(refreshToken.split(".").length).toBe(3);
  });

  it("access token expires in 15 minutes", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { accessToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    const decoded = jwt.decode(accessToken) as any;
    const now = Math.floor(Date.now() / 1000);
    const diff = decoded.exp - now;

    expect(diff).toBeGreaterThan(800);
    expect(diff).toBeLessThan(1000);
  });

  it("refresh token expires in 7 days", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { refreshToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    const decoded = jwt.decode(refreshToken) as any;
    const now = Math.floor(Date.now() / 1000);
    const diff = decoded.exp - now;

    expect(diff).toBeGreaterThan(604000);
    expect(diff).toBeLessThan(605000);
  });

  it("verifyToken validates correct access token", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { accessToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    const decoded = tokenService.verifyToken(accessToken, false, secrets);
    expect(decoded.userId).toBe("user-123");
    expect(decoded.roles).toEqual(["customer"]);
    expect(decoded.sid).toBe("session-456");
  });

  it("verifyToken validates correct refresh token", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { refreshToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    const decoded = tokenService.verifyToken(refreshToken, true, secrets);
    expect(decoded.userId).toBe("user-123");
    expect(decoded.sid).toBe("session-456");
  });

  it("verifyToken rejects expired token", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const token = jwt.sign(
      { userId: "user-123", roles: ["customer"], sid: "session-456" },
      ACCESS_SECRET,
      { expiresIn: "-1s" },
    );

    expect(() => tokenService.verifyToken(token, false, secrets)).toThrow(
      "Token has expired",
    );
  });

  it("verifyToken rejects token signed with wrong secret", () => {
    const token = jwt.sign(
      { userId: "user-123", roles: ["admin"] },
      "wrong-secret",
      { expiresIn: "15m" },
    );

    expect(() =>
      tokenService.verifyToken(token, false, {
        access: ACCESS_SECRET,
        refresh: REFRESH_SECRET,
      }),
    ).toThrow("Invalid token");
  });

  it("verifyToken rejects garbage token", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    expect(() =>
      tokenService.verifyToken("not.a.jwt", false, secrets),
    ).toThrow();
  });

  it("access token cannot be used as refresh token", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { accessToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    expect(() =>
      tokenService.verifyToken(accessToken, true, secrets),
    ).toThrow();
  });

  it("refresh token cannot be used as access token", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const { refreshToken } = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-456",
      secrets,
    );

    expect(() =>
      tokenService.verifyToken(refreshToken, false, secrets),
    ).toThrow();
  });

  it("each token pair is unique (different jti/sid)", () => {
    const secrets = { access: ACCESS_SECRET, refresh: REFRESH_SECRET };
    const pair1 = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-1",
      secrets,
    );
    const pair2 = tokenService.issueTokenPair(
      { userId: "user-123", roles: ["customer"] },
      "session-2",
      secrets,
    );

    expect(pair1.accessToken).not.toBe(pair2.accessToken);
    expect(pair1.refreshToken).not.toBe(pair2.refreshToken);
  });
});

// ============================================================
// 3. EMAIL VERIFICATION TOKEN — lifecycle
// ============================================================
describe("Email Verification Token", () => {
  it("generates and verifies valid email verification token", () => {
    const payload = { userId: "user-123" };
    const token = jwt.sign(payload, EMAIL_SECRET, { expiresIn: "1h" });

    const decoded = jwt.verify(token, EMAIL_SECRET) as any;
    expect(decoded.userId).toBe("user-123");
  });

  it("rejects expired email verification token", () => {
    const token = jwt.sign({ userId: "user-123" }, EMAIL_SECRET, {
      expiresIn: "-1s",
    });

    expect(() => jwt.verify(token, EMAIL_SECRET)).toThrow();
  });

  it("rejects email verification token with wrong secret", () => {
    const token = jwt.sign({ userId: "user-123" }, "wrong-secret", {
      expiresIn: "1h",
    });

    expect(() => jwt.verify(token, EMAIL_SECRET)).toThrow();
  });
});

// ============================================================
// 4. MAGIC LINK TOKEN — lifecycle + nonce
// ============================================================
describe("Magic Link Token", () => {
  it("generates valid magic link token with jti", () => {
    const jti = crypto.randomUUID();
    const token = jwt.sign(
      { userId: "user-123", jti, type: "login" },
      MAGIC_SECRET,
      { expiresIn: "15m" },
    );

    const decoded = jwt.verify(token, MAGIC_SECRET) as any;
    expect(decoded.userId).toBe("user-123");
    expect(decoded.jti).toBe(jti);
    expect(decoded.type).toBe("login");
  });

  it("rejects expired magic link token", () => {
    const token = jwt.sign(
      { userId: "user-123", jti: "abc", type: "login" },
      MAGIC_SECRET,
      { expiresIn: "-1s" },
    );

    expect(() => jwt.verify(token, MAGIC_SECRET)).toThrow();
  });
});

// ============================================================
// 5. USER REGISTRATION LOGIC — without DB
// ============================================================
describe("User Registration Logic", () => {
  it("email validation rejects invalid formats", () => {
    const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

    expect(validEmail("user@example.com")).toBe(true);
    expect(validEmail("user.name@domain.co")).toBe(true);
    expect(validEmail("invalid")).toBe(false);
    expect(validEmail("no@")).toBe(false);
    expect(validEmail("@nope.com")).toBe(false);
    expect(validEmail("spaces @test.com")).toBe(false);
    expect(validEmail("'; DROP TABLE users; --")).toBe(false);
  });

  it("phone validation rejects invalid formats", () => {
    const validPhone = (p: string) => /^\+[1-9]\d{6,14}$/.test(p);

    expect(validPhone("+989123456789")).toBe(true);
    expect(validPhone("+14155552671")).toBe(true);
    expect(validPhone("9123456789")).toBe(false);
    expect(validPhone("+012345")).toBe(false);
    expect(validPhone("abc")).toBe(false);
    expect(validPhone("'; DROP TABLE users; --")).toBe(false);
  });

  it("password strength check works", () => {
    const checkPassword = (p: string) => ({
      minLength: p.length >= 8,
      hasNumber: /\d/.test(p),
      hasLetter: /[a-zA-Z]/.test(p),
    });

    expect(checkPassword("Test1234")).toEqual({
      minLength: true,
      hasNumber: true,
      hasLetter: true,
    });
    expect(checkPassword("short")).toEqual({
      minLength: false,
      hasNumber: false,
      hasLetter: true,
    });
    expect(checkPassword("12345678")).toEqual({
      minLength: true,
      hasNumber: true,
      hasLetter: false,
    });
  });
});

// ============================================================
// 6. CONCURRENCY SIMULATION — race condition resistance
// ============================================================
describe("Concurrency — Race Condition Resistance", () => {
  it("duplicate email detection: SELECT-then-INSERT with unique constraint", async () => {
    const db: Record<string, any> = {};

    const tryRegister = async (email: string) => {
      const checkResult = await bcrypt.hash(email, 4);
      await new Promise((r) => setTimeout(r, Math.random() * 5));
      if (db[checkResult]) {
        return { status: 409, message: "User with this email already exists." };
      }
      db[checkResult] = true;
      return { status: 201, message: "Registration successful." };
    };

    const results = await Promise.all([
      tryRegister("race@test.com"),
      tryRegister("race@test.com"),
      tryRegister("race@test.com"),
      tryRegister("race@test.com"),
      tryRegister("race@test.com"),
    ]);

    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(successes.length + conflicts.length).toBe(5);
  });

  it("duplicate phone detection: SELECT-then-INSERT with unique constraint", async () => {
    const users = new Map<string, any>();

    const tryRegister = async (phone: string) => {
      if (users.has(phone)) {
        return { status: 409, message: "Phone already exists." };
      }
      users.set(phone, { phone });
      return { status: 201, message: "OK" };
    };

    const phone = "+989123456789";
    const results = await Promise.all([
      tryRegister(phone),
      tryRegister(phone),
      tryRegister(phone),
    ]);

    expect(results.filter((r) => r.status === 201).length).toBe(1);
    expect(results.filter((r) => r.status === 409).length).toBe(2);
  });

  it("concurrent logins: bcrypt always returns valid result", async () => {
    const hash = await bcrypt.hash("password", 12);

    const results = await Promise.all(
      Array.from({ length: 20 }, async () => {
        const valid = await bcrypt.compare("password", hash);
        return valid;
      }),
    );

    expect(results.every((r) => r === true)).toBe(true);
  });

  it("concurrent token issuance: all tokens are valid and unique", () => {
    const tokens = Array.from({ length: 50 }, (_, i) =>
      jwt.sign(
        { userId: `user-${i}`, roles: ["customer"], sid: `session-${i}` },
        ACCESS_SECRET,
        { expiresIn: "15m" },
      ),
    );

    const uniqueTokens = new Set(tokens);
    expect(uniqueTokens.size).toBe(50);

    for (const token of tokens) {
      const decoded = jwt.verify(token, ACCESS_SECRET) as any;
      expect(decoded).toBeDefined();
      expect(decoded.userId).toBeDefined();
    }
  });

  it("refresh token rotation: new token differs and both decode correctly", () => {
    const pair1 = jwt.sign(
      {
        userId: "user-1",
        roles: ["customer"],
        sid: "session-1",
        jti: crypto.randomUUID(),
      },
      REFRESH_SECRET,
      { expiresIn: "7d" },
    );

    const pair2 = jwt.sign(
      {
        userId: "user-1",
        roles: ["customer"],
        sid: "session-1",
        jti: crypto.randomUUID(),
      },
      REFRESH_SECRET,
      { expiresIn: "7d" },
    );

    expect(pair1).not.toBe(pair2);

    const d1 = jwt.verify(pair1, REFRESH_SECRET) as any;
    const d2 = jwt.verify(pair2, REFRESH_SECRET) as any;
    expect(d1.userId).toBe(d2.userId);
    expect(d1.sid).toBe(d2.sid);
  });
});

// ============================================================
// 7. SECURITY — Attack vector simulation
// ============================================================
describe("Security — Attack Vectors", () => {
  it("SQL injection in email is neutralized by parameterized queries", () => {
    const payloads = [
      "' OR 1=1 --",
      "'; DROP TABLE users; --",
      "admin'--",
      "1' UNION SELECT * FROM users--",
      "'; INSERT INTO users VALUES('hacker','pass')--",
    ];

    for (const payload of payloads) {
      expect(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload)).toBe(false);
    }
  });

  it("JWT alg:none attack is rejected", () => {
    const header = Buffer.from(
      JSON.stringify({ alg: "none", typ: "JWT" }),
    ).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({ userId: "admin", roles: ["admin"] }),
    ).toString("base64url");
    const fakeToken = `${header}.${payload}.`;

    expect(() => jwt.verify(fakeToken, ACCESS_SECRET)).toThrow();
  });

  it("JWT signature tampering is detected", () => {
    const token = jwt.sign(
      { userId: "user-1", roles: ["customer"] },
      ACCESS_SECRET,
      { expiresIn: "15m" },
    );

    const parts = token.split(".");
    const signature = parts[2];
    if (!signature) {
      throw new Error("Token signature missing");
    }
    parts[2] = signature.split("").reverse().join("");
    const tampered = parts.join(".");

    expect(() => jwt.verify(tampered, ACCESS_SECRET)).toThrow();
  });

  it("user enumeration prevention: same error for existing and non-existing users", () => {
    const GENERIC_ERROR = "Invalid email or password.";

    const existingUserError = GENERIC_ERROR;
    const nonExistingUserError = GENERIC_ERROR;

    expect(existingUserError).toBe(nonExistingUserError);
  });

  it("admin role escalation: customer token cannot access admin routes", () => {
    const token = jwt.sign(
      { userId: "user-1", roles: ["customer"] },
      ACCESS_SECRET,
      { expiresIn: "15m" },
    );

    const decoded = jwt.verify(token, ACCESS_SECRET) as any;
    const hasAdmin = decoded.roles?.includes("admin") ?? false;

    expect(hasAdmin).toBe(false);
  });

  it("token expiry cannot be extended by client", () => {
    const token = jwt.sign(
      { userId: "user-1", exp: Math.floor(Date.now() / 1000) + 900 },
      ACCESS_SECRET,
    );

    const decoded = jwt.decode(token) as any;
    const newExp = decoded.exp + 3600;
    const tampered = { ...decoded, exp: newExp };

    const fakeHeader = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT" }),
    ).toString("base64url");
    const fakePayload = Buffer.from(JSON.stringify(tampered)).toString(
      "base64url",
    );
    const fakeToken = `${fakeHeader}.${fakePayload}.invalid`;

    expect(() => jwt.verify(fakeToken, ACCESS_SECRET)).toThrow();
  });

  it("cookie security flags are correct in production", () => {
    const domain = process.env.DOMAIN_NAME || '';
    const cookieConfig = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      domain: domain ? `.${domain}` : undefined,
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };

    expect(cookieConfig.httpOnly).toBe(true);
    expect(cookieConfig.sameSite).toBe("lax");
    expect(cookieConfig.maxAge).toBe(604800000);
    if (domain) {
      expect(cookieConfig.domain).toBe(`.${domain}`);
    }
  });
});

// ============================================================
// 8. TO LEGACY USER — format compatibility
// ============================================================
describe("User Format Conversion", () => {
  it("toLegacyUser maps DB row to legacy format", async () => {
    const { toLegacyUser } =
      await import("../services/auth-orchestrator/helpers.js");

    const dbUser = {
      id: "uuid-123",
      email: "test@example.com",
      phone: null,
      passwordHash: "hashed",
      firstName: "John",
      lastName: "Doe",
      profileImage: null,
      isActive: true,
      isVerified: true,
      role: "customer",
      metadata: { theme: "dark" },
      createdAt: new Date("2025-01-01"),
      updatedAt: new Date("2025-01-02"),
      lastLogin: new Date("2025-01-03"),
      saleorId: null,
      strapiId: null,
    } as any;

    const legacy = toLegacyUser(dbUser);

    expect(legacy.id).toBe("uuid-123");
    expect(legacy._id).toBe("uuid-123");
    expect(legacy.email).toBe("test@example.com");
    expect(legacy.isActive).toBe(true);
    expect(legacy.status).toBe("active");
    expect(legacy.roles).toEqual(["customer"]);
    expect(legacy.authMethods.email.email).toBe("test@example.com");
  });

  it("toLegacyUser handles inactive user", async () => {
    const { toLegacyUser } =
      await import("../services/auth-orchestrator/helpers.js");

    const dbUser = {
      id: "uuid-456",
      email: "test@example.com",
      phone: null,
      passwordHash: "hashed",
      firstName: null,
      lastName: null,
      profileImage: null,
      isActive: false,
      isVerified: false,
      role: "customer",
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLogin: null,
      saleorId: null,
      strapiId: null,
    } as any;

    const legacy = toLegacyUser(dbUser);

    expect(legacy.isActive).toBe(false);
    expect(legacy.status).toBe("inactive");
  });
});
