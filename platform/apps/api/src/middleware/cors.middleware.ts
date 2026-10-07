import type { CorsOptions } from "cors";

// Phase-1 multi-tenancy: CORS origin policy lives here (not inline in
// app.ts) so it is unit-testable and reusable by future edge services.
//
// Policy (production):
//   1. static platform + localhost list (unchanged legacy behavior),
//   2. extra customer (BYOD) domains via CORS_EXTRA_ORIGINS (comma-separated),
//   3. the hub apex (artemify.cloud — dashboard fetches the API cross-origin
//      WITH credentials; without this entry hub login is dead in browsers),
//   4. any *.artemify.cloud subdomain (future shops, no redeploy),
//   5. everything else → fail-closed (no CORS headers, no exception).
// Non-production keeps the legacy permissive behavior (origin: true).

const HUB_APEX = `https://${process.env.HUB_DOMAIN || process.env.HUB_BASE_DOMAIN || "artemify.cloud"}`;

export const ALLOWED_ORIGINS = [
  HUB_APEX,
  `http://${process.env.DOMAIN_NAME || ""}`,
  `http://www.${process.env.DOMAIN_NAME || ""}`,
  `https://${process.env.DOMAIN_NAME || ""}`,
  `https://www.${process.env.DOMAIN_NAME || ""}`,
  `http://admin.${process.env.DOMAIN_NAME || ""}`,
  `https://admin.${process.env.DOMAIN_NAME || ""}`,
  `http://artemis.${process.env.DOMAIN_NAME || ""}`,
  `https://artemis.${process.env.DOMAIN_NAME || ""}`,
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:4028",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "http://127.0.0.1:4028",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://pixelstack.local:3000",
  "http://pixelstack.local:3001",
];

export const CORS_ALLOWED_HEADERS = [
  "Content-Type",
  "Authorization",
  "X-Requested-With",
  "Accept",
  "Origin",
  "x-device-id",
  "x-preview-token",
  "x-pixelstack-channel",
  "x-pixelstack-locale",
  "x-pixelstack-shop",
  "Cache-Control",
  "Pragma",
  "Expires",
];

export function extraOrigins(): string[] {
  return (process.env.CORS_EXTRA_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

const DYNAMIC_ORIGIN_PATTERNS = [/^https:\/\/[a-z0-9-]+\.artemify\.cloud$/];

export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // same-origin / curl / mobile apps
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (extraOrigins().includes(origin)) return true;
  return DYNAMIC_ORIGIN_PATTERNS.some((re) => re.test(origin));
}

export function resolveCorsOrigin(
  origin: string | undefined,
  callback: (err: Error | null, allow?: boolean) => void,
): void {
  callback(null, isOriginAllowed(origin));
}

export const corsOriginHandler: CorsOptions["origin"] =
  process.env.NODE_ENV === "production" ? resolveCorsOrigin : true;
