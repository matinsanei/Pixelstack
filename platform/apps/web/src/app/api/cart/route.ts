import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies } from './_helpers';

export async function GET(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') || '';

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${API_BASE_URL}/api/cart`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      if (response.status === 404) {
        return forwardCookies(response, { error: 'Cart not found' });
      }
      const errorData = await response.text();
      console.error('Backend API error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: 'Failed to fetch cart' });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
