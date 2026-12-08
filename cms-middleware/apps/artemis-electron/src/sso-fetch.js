// src/sso-fetch.js — zero-friction auth: any API 401 bounces the browser
// through hub SSO (OTP, no passwords here) and lands back in the studio.
//
// Installed once from index.jsx before App renders. Guards:
//  - only same-origin /api/* failures trigger (never the SSO hop itself,
//    never third-party calls),
//  - one redirect per page-load (no loops if SSO itself 401s).

const HUB_SSO_URL = 'https://api.artemify.cloud/api/hub/sso/authorize?app=artemis';
let redirected = false;

function isOwnApi(url) {
  try {
    const u = new URL(String(url), window.location.href);
    return u.origin === window.location.origin && u.pathname.startsWith('/api/');
  } catch {
    return false;
  }
}

function isSsoFlow() {
  return window.location.pathname.startsWith('/auth/sso');
}

export function installSsoFetch() {
  if (typeof window === 'undefined' || window.fetch.__artemisSso) return;
  const raw = window.fetch.bind(window);
  const wrapped = (input, init) => {
    return raw(input, init).then((res) => {
      if (
        res.status === 401 &&
        !redirected &&
        !isSsoFlow() &&
        isOwnApi(typeof input === 'string' ? input : input.url)
      ) {
        redirected = true;
        window.location.href = HUB_SSO_URL;
      }
      return res;
    });
  };
  wrapped.__artemisSso = true;
  window.fetch = wrapped;
}
