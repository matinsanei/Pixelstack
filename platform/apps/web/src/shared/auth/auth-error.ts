/**
 * Normalized API error extraction for the auth pages.
 *
 * Works with both axios (`error.response.data`) and raw `fetch` errors.
 * The API returns `{ success, message, statusCode, code?, retryAfter? }` where
 * `code` is a machine-readable id the UI maps to a translation and `retryAfter`
 * is the cooldown (seconds) the UI renders as a live countdown.
 */
export interface ApiErrorPayload {
  message?: string;
  code?: string;
  retryAfter?: number;
  statusCode?: number;
}

export function extractErrorPayload(error: unknown): ApiErrorPayload {
  if (!error) return {};

  const err = error as {
    response?: { data?: Partial<ApiErrorPayload> };
    message?: string;
  };

  const data = err?.response?.data;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    return {
      message: data.message,
      code: data.code,
      retryAfter: typeof data.retryAfter === "number" ? data.retryAfter : undefined,
      statusCode: data.statusCode,
    };
  }

  return {
    message: typeof err?.message === "string" ? err.message : undefined,
  };
}

/** True when the server applied a rate limit / cooldown with `retryAfter`. */
export function hasCooldown(payload: ApiErrorPayload): boolean {
  return (
    typeof payload?.retryAfter === "number" &&
    Number.isFinite(payload.retryAfter) &&
    payload.retryAfter > 0
  );
}
