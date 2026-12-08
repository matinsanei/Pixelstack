import { NextRequest } from 'next/server';
import { logger } from '@/lib/logger';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { address } = body;

    if (!address) {
      return forwardCookies(new Response(null, { status: 400 }), { error: 'Missing required field: address' });
    }

    const response = await fetch(`${API_BASE_URL}/api/cart/shipping-address`, {
      method: 'POST',
      headers: proxyHeaders(request),
      body: JSON.stringify({ address }),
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
    console.error('Error in cart shipping-address route:', error);
    return forwardCookies(new Response(null, { status: 500 }), { error: 'Internal server error' });
  }
}
