import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') || '';

    const response = await fetch(`${API_BASE_URL}/api/cart/clear`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Backend API error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: 'Failed to clear cart' });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart clear route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
