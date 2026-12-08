// src/lib/fetch-with-timeout.ts
// Hard-timeout wrapper around fetch. When the backend is down, DNS/connection
// resolution can hang (e.g. `getaddrinfo EAI_AGAIN custom-api`) and stall a
// page render. AbortSignal.timeout caps that so a dead backend never blocks
// the route — a caught rejection flows to the existing fallback/notFound path.
// No external dependency; aborting only affects the network request, not the
// Next.js data cache (`next.revalidate` still applies).
export function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 5000,
): Promise<Response> {
  return fetch(input, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}