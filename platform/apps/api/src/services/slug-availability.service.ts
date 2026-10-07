// src/services/slug-availability.service.ts
//
// Subdomain availability (pure logic — unit-tested; routes supply the data).
// A slug is TAKEN when ANY of these hold: bad format, reserved word, static
// registry (SHOPS_JSON), dynamic registry (provisioned shops), or a live
// hub application. DNS is deliberately NOT consulted: the wildcard covers
// every auto-subdomain, so DNS can neither confirm nor deny anything.

const RESERVED = new Set([
  "admin", "api", "www", "mail", "ftp", "shops", "hub", "support",
  "help", "status", "blog", "docs", "cdn", "static", "media", "auth",
  "login", "signup", "dashboard", "default", "test", "staging", "dev",
]);

export type SlugState =
  | { available: true }
  | { available: false; reason: "format" | "reserved" | "taken" };

export function checkSlugFormat(raw: unknown): SlugState {
  const slug = String(raw || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(slug) || slug.startsWith("-") || slug.endsWith("-") || slug.includes("--")) {
    return { available: false, reason: "format" };
  }
  if (RESERVED.has(slug)) return { available: false, reason: "reserved" };
  return { available: true };
}

export interface SlugTakenInput {
  staticIds: string[];
  dynamicIds: string[];
  applicationSlugs: string[];
}

/** Pure set-membership (routes pass DB/registry reads; tests pass fakes). */
export function isSlugTaken(slug: string, input: SlugTakenInput): boolean {
  const s = slug.trim().toLowerCase();
  const has = (list: string[]) => list.some((x) => String(x || "").toLowerCase() === s);
  return has(input.staticIds) || has(input.dynamicIds) || has(input.applicationSlugs);
}

export function checkSlugAvailability(slug: string, input: SlugTakenInput): SlugState {
  const fmt = checkSlugFormat(slug);
  if (!fmt.available) return fmt;
  if (isSlugTaken(slug, input)) return { available: false, reason: "taken" };
  return { available: true };
}
