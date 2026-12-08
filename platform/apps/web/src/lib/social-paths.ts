// Social surface detector — shop chrome (shop nav, cart, shop footer,
// commerce tabs) hides on these paths; social chrome shows instead.
// Shop routes keep every pixel untouched.
const SOCIAL_PREFIXES = [
  "/feed",
  "/post",
  "/u/",
  "/u",
  "/g/",
  "/g",
  "/c/",
  "/c",
  "/messages",
  "/explore",
];

export function isSocialPath(pathname?: string | null): boolean {
  if (!pathname) return false;
  const clean = pathname.replace(/\/+$/, "") || "/";
  return SOCIAL_PREFIXES.some(
    (p) => clean === p || clean.startsWith(p.endsWith("/") ? p : `${p}/`)
  );
}
