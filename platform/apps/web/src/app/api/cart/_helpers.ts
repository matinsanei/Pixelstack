import { NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

/**
 * Forwards Set-Cookie headers from the backend to the browser.
 * Critical for guestSessionId persistence across requests.
 */
export function forwardCookies(backendResponse: Response, data: any): NextResponse {
  const responseHeaders = new Headers();
  const setCookie = backendResponse.headers.get('set-cookie');
  if (setCookie) {
    responseHeaders.set('Set-Cookie', setCookie);
  }
  return NextResponse.json(data, { status: backendResponse.status, headers: responseHeaders });
}

export { API_BASE_URL };
