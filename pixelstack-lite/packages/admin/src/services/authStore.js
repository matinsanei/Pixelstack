// Token store — sessionStorage (survives refresh, clears on tab close)
const KEY = 'pixelstack_access_token';

export function getAccessToken() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token) {
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    // storage full or blocked
  }
}

export function clearAccessToken() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
