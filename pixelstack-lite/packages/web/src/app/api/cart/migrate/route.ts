import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const cookie = request.headers.get('cookie') || '';
    const authorization = request.headers.get('authorization') || '';

    const response = await fetch(`${API_BASE_URL}/api/cart/migrate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
        ...(authorization && { 'Authorization': authorization }),
      },
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Cart migrate error:', { status: response.status, error: errorData });
      return forwardCookies(response, { error: 'Failed to migrate cart' });
    }

    const data = await response.json();
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart migrate route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
