# PixelStack Enterprise — Security Audit Report

**Date:** 2026-06-23
**Last Updated:** 2026-07-23
**Auditor:** Automated + Manual Review
**Scope:** Custom API (`platform/apps/api`) — Authentication, Session Management, Authorization, Input Validation
**Severity Scale:** CRITICAL > HIGH > MEDIUM > LOW

---

## Executive Summary

A full security audit was conducted on the Custom API authentication and authorization layer. The audit identified **4 Critical**, **2 High**, **2 Medium**, and **2 Low** severity vulnerabilities. Additionally, **13 security tests passed** confirming existing protections are effective. This report documents every finding with exact file locations, impact, and recommended remediation.

### Remediation Status (Updated 2026-07-23)

| ID | Status | Fix |
|----|--------|-----|
| C1 | **FIXED** | Superuser bypass removed. Admin credentials must come from env vars. |
| C2 | **FIXED** | Cookie `secure` flag set to `config.IS_PRODUCTION`. |
| C3 | **FIXED** | Email registration sets `isActive: false, isVerified: false`. Login enforces `isActive` check. |
| C4 | **FIXED** | Unique constraint (23505) caught and returned as 409. |
| H1 | **FIXED** | Dummy hash comparison ensures constant-time response. |
| H2 | **FIXED** | Superuser bypass removed — no more phantom userId. |
| M1 | **FIXED** | `authMiddleware` added before `adminAuthMiddleware` on Docker routes. |
| M2 | **FIXED** | Generic error message used for all login failures. |
| L1 | **FIXED** | Helmet `xXssProtection` enabled. |
| L2 | **OK** | Only userId/sessionId logged, no token values. |

### Second-Pass Fixes (2026-07-23)

| Issue | Status | Fix |
|-------|--------|-----|
| No refresh token rotation | **FIXED** | Session DB row updated with new token on refresh. Old token invalidated. |
| Refresh token reuse detection | **FIXED** | `findUserByValidSession` compares presented token vs stored token; mismatch revokes session. |
| accessToken cookie not cleared on logout | **FIXED** | Both `refreshToken` and `accessToken` cookies cleared on logout. |
| `unhandledRejection` doesn't exit | **FIXED** | Process exits in production to prevent corrupted state. |
| Google OAuth hardcoded localhost | **FIXED** | Uses `API_BASE_URL` env var. |
| Magic link hardcoded localhost | **FIXED** | Uses `FRONTEND_URL` env var. |
| Email verification hardcoded localhost | **FIXED** | Uses `API_BASE_URL` / `FRONTEND_URL` env vars. |
| DB pool sizing for scale | **OK** | 15 conn/worker × 4 workers = 60 total. PgBouncer buffers. Handles 100+ concurrent users. |

---

## Critical Vulnerabilities

### C1 — Superuser Bypass via Hardcoded Password

| Field | Detail |
|-------|--------|
| **Severity** | CRITICAL |
| **File** | `platform/apps/api/src/config/index.ts:12-13` |
| **Handler** | `platform/apps/api/src/api/auth-controller/handlers/email-password.handlers.js:52-73` |

**Description:**
Default admin credentials (`admin@pixelstack.cloud` / `adminps1234`) are hardcoded in `config/index.ts` with fallback values:
```typescript
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@pixelstack.cloud';
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'adminps1234';
```

The login handler (`email-password.handlers.js:52-73`) intercepts requests matching these credentials and issues a token with `roles: ["admin", "customer"]` **without any DB lookup or password hashing**:
```javascript
if (email === config.ADMIN_EMAIL && password === config.ADMIN_PASSWORD) {
  const tokenPayload = { userId: "superuser", roles: ["admin", "customer"] };
  // ...issues tokens, bypasses all auth
}
```

**Impact:** Anyone who discovers the default password gains full admin access. The hardcoded fallback means this works even when environment variables are not set.

**Remediation:**
- Remove hardcoded fallback values — require `ADMIN_EMAIL` and `ADMIN_PASSWORD` from env or crash on startup.
- Replace plaintext comparison with bcrypt hash comparison.
- Implement account lockout after failed attempts.

---

### C2 — Refresh Token Cookie Missing Secure Flag

| Field | Detail |
|-------|--------|
| **Severity** | CRITICAL |
| **File** | `platform/apps/api/src/api/auth-controller/config.js:36` |

**Description:**
The refresh token cookie is configured with `secure: false`:
```javascript
export const cookieOptions = {
  httpOnly: true,
  secure: false, // Must be false for HTTP
  sameSite: "lax",
  // ...
};
```

**Impact:** The refresh token is transmitted over plaintext HTTP, making it vulnerable to Man-in-the-Middle (MITM) interception. An attacker on the same network can steal the token and hijack sessions.

**Remediation:**
- Set `secure: true` when `NODE_ENV === 'production'`.
- Ensure HTTPS is enforced at the Traefik edge before deploying.

---

### C3 — Registration Without Email Verification

| Field | Detail |
|-------|--------|
| **Severity** | CRITICAL |
| **File** | `platform/apps/api/src/services/auth-orchestrator/user-registration.service.ts:33-36` |
| **Handler** | `platform/apps/api/src/api/auth-controller/handlers/email-password.handlers.js:10-41` |

**Description:**
New accounts are immediately activated on registration:
```typescript
isActive: true,
isVerified: true,
```

The registration handler returns `"Account is active."` and attempts to send a verification email but does not block registration or require verification before granting access. The email verification flow exists (`handleVerifyEmail`) but is not enforced.

**Impact:** Anyone can create accounts with arbitrary emails without proving ownership. This enables spam account creation, email spoofing, and potential abuse of email-based features.

**Remediation:**
- Set `isActive: false, isVerified: false` on registration.
- Require email verification before allowing login.
- Return `"Registration successful. Please verify your email."` response.

---

### C4 — Race Condition on Registration (Duplicate Email)

| Field | Detail |
|-------|--------|
| **Severity** | CRITICAL |
| **File** | `platform/apps/api/src/services/auth-orchestrator/user-registration.service.ts:16-26` |

**Description:**
The registration flow performs a SELECT then INSERT without any mutex or transaction-level locking:
```typescript
const existingUser = await db.select().from(users).where(eq(users.email, email)).limit(1);
if (existingUser.length > 0) { /* throw 409 */ }
const inserted = await db.insert(users).values({...}).returning();
```

Concurrent requests with the same email can all pass the existence check before any INSERT completes, resulting in duplicate accounts or 500 errors from the unique constraint violation.

**Impact:** Race condition leads to inconsistent state: 1 success + multiple 500/409 errors, potential duplicate accounts.

**Remediation:**
- Add a unique constraint at the application level using a distributed lock (Redis SETNX) or wrap in a serializable transaction.
- The DB already has `unique()` on email — rely on the constraint and handle the `unique_violation` error gracefully with a 409 response.

---

## High Vulnerabilities

### H1 — Timing Attack — Email Enumeration

| Field | Detail |
|-------|--------|
| **Severity** | HIGH |
| **File** | `platform/apps/api/src/services/auth-orchestrator/user-login.service.ts:20-24` |

**Description:**
When an email is not found, the function throws immediately (~6ms). When the email exists, bcrypt comparison runs (~100ms). An attacker measuring response times can distinguish valid from invalid emails.

```typescript
if (!user) {
  const error = new Error('Invalid email or password.'); // ~6ms
  throw error;
}
// ...bcrypt runs only if user exists (~100ms)
```

**Impact:** Email enumeration allows attackers to build target lists for credential stuffing, phishing, and social engineering.

**Remediation:**
- Always execute bcrypt comparison even when user is not found (compare against a dummy hash).
- Add a constant-time wrapper or fixed-delay response.

---

### H2 — Superuser Token Causes DB Query Failure (500 Error Leak)

| Field | Detail |
|-------|--------|
| **Severity** | HIGH |
| **File** | `platform/apps/api/src/api/auth-controller/handlers/email-password.handlers.js:56` |
| **Token Service** | `platform/apps/api/src/services/token.service.ts` |

**Description:**
The superuser login issues a token with `userId: "superuser"` — a non-existent DB row. Any authenticated endpoint that queries the user by ID (e.g., profile, session validation) will fail with a 500 error, potentially leaking stack traces and internal details.

**Impact:** The superuser account is effectively broken for any DB-backed operation. Error stack traces may leak in development mode.

**Remediation:**
- Remove the superuser bypass entirely (see C1).
- If a bootstrap admin is needed, create a real DB user and enforce proper authentication.

---

## Medium Vulnerabilities

### M1 — Docker Routes Missing authMiddleware

| Field | Detail |
|-------|--------|
| **Severity** | MEDIUM |
| **File** | `platform/apps/api/src/app.ts:165` |

**Description:**
The Docker monitoring routes use only `adminAuthMiddleware` without `authMiddleware`:
```typescript
apiRouter.use('/docker', adminAuthMiddleware, dockerRoutes);
```

Since `adminAuthMiddleware` reads `req.user.roles` (populated by `authMiddleware`), and `authMiddleware` is not applied, `req.user` is always `undefined`. This means `roles` will be `[]` and the admin check will always fail — nobody can access Docker routes.

**Impact:** Docker container management endpoints are completely inaccessible. Not a security breach but a functional bug that could mask a real auth gap if "fixed" by simply adding `req.user` without auth.

**Remediation:**
- Add `authMiddleware` before `adminAuthMiddleware`: `apiRouter.use('/docker', authMiddleware, adminAuthMiddleware, dockerRoutes);`

---

### M2 — Information Leak via OAuth Login Method Detection

| Field | Detail |
|-------|--------|
| **Severity** | MEDIUM |
| **File** | `platform/apps/api/src/services/auth-orchestrator/user-login.service.ts:26-29` |

**Description:**
When a user exists but has no password hash (OAuth-only account), the error message reveals the login method:
```typescript
if (!user.passwordHash) {
  const error = new Error('This account uses a different login method.');
  error.statusCode = 400;
  throw error;
}
```

**Impact:** An attacker can determine whether a target email uses Google OAuth, phone login, or magic link — enabling targeted phishing.

**Remediation:**
- Return the same generic `"Invalid email or password."` message for all failure cases.

---

## Low Vulnerabilities

### L1 — XSS Protection Header Disabled

| Field | Detail |
|-------|--------|
| **Severity** | LOW |
| **Middleware** | `helmet()` in `platform/apps/api/src/app.ts:87` |

**Description:**
Helmet's default `xXssProtection` is `0` (disabled). Modern browsers no longer use this header, but legacy browsers (older IE, Android WebView) that rely on it are left unprotected.

**Impact:** Minimal — affects only legacy browsers. Modern CSP provides XSS protection.

**Remediation:**
- Set `helmet({ xXssProtection: { value: '1; mode=block' } })` for defense-in-depth.

---

### L2 — JWT Tokens Potentially Logged at DEBUG Level

| Field | Detail |
|-------|--------|
| **Severity** | LOW |
| **File** | `platform/apps/api/src/services/token.service.ts:49` |

**Description:**
The token service logs at DEBUG level:
```typescript
logger.debug(`Token pair issued for user ${payload.userId}, session ${sessionId}`);
```

Currently safe, but if DEBUG logging is enabled in production or if the logger is configured to dump full objects, JWT tokens could appear in logs.

**Impact:** Token leakage in logs would allow session hijacking.

**Remediation:**
- Never log token values, only userId and sessionId.
- Ensure DEBUG level is disabled in production.

---

## Passed Security Tests (13/13)

| # | Test | Result |
|---|------|--------|
| 1 | SQL Injection (login) | PASS — Drizzle ORM parameterized queries |
| 2 | SQL Injection (register) | PASS |
| 3 | SQL Injection (filters) | PASS |
| 4 | NoSQL Injection | PASS |
| 5 | JWT alg:none bypass | PASS — Returns 403 |
| 6 | XSS in search | PASS — Not reflected |
| 7 | Path traversal | PASS — Returns 404 |
| 8 | CORS misconfiguration | PASS — Allow-Origin not wildcard |
| 9 | Security Headers | PASS — CSP, HSTS, X-Frame-Options active |
| 10 | Rate Limiting | PASS — 429 after threshold |
| 11 | GraphQL direct access | PASS — MANAGE_ORDERS required |
| 12 | HTTP method tampering | PASS — Returns 404 |
| 13 | Brute force magic code | PASS — Rate limit after 3 attempts |

---

## Remediation Priority

| Priority | ID | Action | Effort |
|----------|----|--------|--------|
| 1 | C1 | Remove hardcoded superuser bypass, require env vars | Low |
| 2 | C2 | Set `secure: true` in production cookie config | Low |
| 3 | C3 | Enforce email verification before account activation | Medium |
| 4 | C4 | Add unique constraint error handling + optional distributed lock | Medium |
| 5 | H1 | Constant-time login response (always run bcrypt) | Low |
| 6 | M1 | Add `authMiddleware` to Docker routes | Low |
| 7 | M2 | Unify login error messages | Low |
| 8 | H2 | Remove superuser bypass (covered by C1) | Low |
| 9 | L1 | Enable XSS protection header via Helmet | Low |
| 10 | L2 | Audit logger configuration for production | Low |

---

*Report generated: 2026-06-23
Platform: PixelStack Enterprise Custom API
Engineer: Matin Sanei*
