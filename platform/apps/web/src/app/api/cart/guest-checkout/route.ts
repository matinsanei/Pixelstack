import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { API_BASE_URL, forwardCookies, proxyHeaders } from '../_helpers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { amount, paymentGateway } = body;

    logger.log('Guest checkout request body:', body);

    const response = await fetch(`${API_BASE_URL}/api/cart/guest-checkout`, {
      method: 'POST',
      headers: proxyHeaders(request),
      body: JSON.stringify({ amount, paymentGateway }),
    });

    logger.log('Backend response status:', response.status);

    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch {
        errorData = await response.text();
      }

      console.error('Backend API error:', {
        status: response.status,
        error: errorData,
      });

      return forwardCookies(response, { error: `Backend error: ${response.status}` });
    }

    const data = await response.json();
    logger.log('Backend success response:', data);
    return forwardCookies(response, data);
  } catch (error) {
    console.error('Error in cart guest-checkout route:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
