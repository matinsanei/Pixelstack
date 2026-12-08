// src/services/hub-sso.service.ts
//
// Passwordless hop hub → artemis/cms (Authelia replacement).
//
// The hub is the ONLY place users type anything (OTP). To enter an app
// without another login screen, the hub mints a short-lived, single-use,
// HMAC-signed ticket and redirects the browser to the app's exchange
// endpoint. Tickets are bound to (app, email) and expire in 120s.

import crypto from "crypto";

const SECRET = () => {
  const s = process.env.HUB_SSO_SECRET || "";
  if (!s) throw new Error("HUB_SSO_SECRET not configured — SSO unavailable.");
  return s;
};

export type SsoApp = "artemis" | "cms";

export interface SsoTicket {
  v: 1;
  app: SsoApp;
  email: string;
  role: "admin" | "user";
  iat: number;
  exp: number;
  jti: string;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/** Mint a ticket (hub side). TTL 120s, single-use enforced by the app. */
export function mintTicket(app: SsoApp, email: string, role: "admin" | "user"): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SsoTicket = {
    v: 1,
    app,
    email: email.trim().toLowerCase(),
    role,
    iat: now,
    exp: now + 120,
    jti: crypto.randomBytes(12).toString("hex"),
  };
  const body = b64url(JSON.stringify(payload));
  const sig = crypto.createHmac("sha256", SECRET()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

/** Role mapping: hub users.role → app role (platform admins stay admins). */
export function appRoleFor(hubRole: string | null | undefined): "admin" | "user" {
  return hubRole === "admin" ? "admin" : "user";
}
