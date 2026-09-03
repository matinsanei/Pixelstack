import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../../cart/_helpers';

export async function GET(request: NextRequest) {
  const provinceId = request.nextUrl.searchParams.get('provinceId') || '';
  const url = `${API_BASE_URL}/api/logistics/cities?provinceId=${encodeURIComponent(provinceId)}`;
  const response = await fetch(url, { headers: proxyHeaders(request) });
  const data = await response.json().catch(() => ({}));
  return forwardCookies(response, data);
}
