const TOKEN_KEY = 'pixelstack_admin_token';

export function getAccessToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token) {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage full or unavailable
  }
}

export function removeAccessToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

/**
 * Decide what a 401 means before touching the shared session.
 *
 * The API answers 401 both for a real credential problem (missing, expired or
 * revoked token) and when its verification check could not run (database
 * outage). Only the first case should drop the token; a transient outage must
 * keep the session and the user's unsaved work.
 *
 * @param payload parsed response body (optional)
 * @returns the message to show the user
 */
export function handleUnauthorizedResponse(payload) {
  const code = String((payload && payload.code) || '');
  const text = String((payload && (payload.error || payload.message)) || '');
  if (
    code === 'ADMIN_VERIFICATION_FAILED' ||
    code === 'REVOCATION_CHECK_UNAVAILABLE' ||
    /unavailable|database|could not verify|admin verification failed|try again/i.test(text)
  ) {
    return text || 'Could not verify the session right now. Please retry.';
  }
  removeAccessToken();
  if (typeof window !== 'undefined') {
    window.location.assign('/login');
  }
  return 'Session expired. Redirecting to login...';
}
