import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../../cart/_helpers';

export async function GET(request: NextRequest) {
  const response = await fetch(`${API_BASE_URL}/api/logistics/provinces`, {
    headers: proxyHeaders(request),
  });
  const data = await response.json().catch(() => ({}));
  return forwardCookies(response, data);
}
