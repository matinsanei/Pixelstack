import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { variantId, quantity, channel } = body;

    if (!variantId || !quantity || !channel) {
      return forwardCookies(new Response(null, { status: 400 }), { error: 'Missing required fields: variantId, quantity, channel' });
    }

    const response = await fetch(`${API_BASE_URL}/api/cart/items`, {
      method: 'POST',
      headers: proxyHeaders(request),
      body: JSON.stringify({ variantId, quantity, channel }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Backend API error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: 'Failed to add item to cart' });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart items route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
