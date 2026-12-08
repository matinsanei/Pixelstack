import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { amount, paymentGateway } = body;

    logger.log('Guest checkout request body:', body);

    const cookie = request.headers.get('cookie') || '';

    const response = await fetch(`${API_BASE_URL}/api/cart/guest-checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      },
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

      return NextResponse.json(
        { error: `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    logger.log('Backend success response:', data);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Error in cart guest-checkout route:', error);
    return NextResponse.json(
      { error: `Internal server error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    );
  }
}
