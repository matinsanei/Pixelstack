import { NextRequest } from 'next/server';
import { logger } from '@/lib/logger';
import { API_BASE_URL, forwardCookies } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const cookie = request.headers.get('cookie') || '';

    const isGuest = !cookie.includes('accessToken=');
    const endpoint = isGuest ? '/api/cart/guest-checkout' : '/api/cart/checkout';

    logger.log('Checkout request:', { endpoint, isGuest });

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorData;
      try { errorData = await response.json(); } catch { errorData = await response.text(); }
      console.error('Backend API error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: `Backend error: ${response.status}` });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart checkout route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
