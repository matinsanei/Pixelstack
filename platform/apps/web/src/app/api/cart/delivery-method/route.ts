import { NextRequest } from 'next/server';
import { API_BASE_URL, forwardCookies } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { deliveryMethodId } = body;

    if (!deliveryMethodId) {
      return forwardCookies(new Response(null, { status: 400 }), { error: 'Missing required field: deliveryMethodId' });
    }

    const cookie = request.headers.get('cookie') || '';

    const response = await fetch(`${API_BASE_URL}/api/cart/delivery-method`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
      body: JSON.stringify({ deliveryMethodId }),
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
    console.error('Error in cart delivery-method route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
