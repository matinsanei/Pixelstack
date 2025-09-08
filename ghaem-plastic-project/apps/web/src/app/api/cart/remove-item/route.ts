import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { lineId } = body;

    if (!lineId) {
      return NextResponse.json(
        { error: 'Missing required field: lineId' },
        { status: 400 }
      );
    }

    // Get checkoutId from cookies
    const checkoutId = request.cookies.get('checkoutId')?.value;
    
    if (!checkoutId) {
      return NextResponse.json(
        { error: 'No active cart found' },
        { status: 404 }
      );
    }

    // Forward the request to the backend API
    const response = await fetch(`${API_BASE_URL}/api/cart/remove-item`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `checkoutId=${checkoutId}`,
      },
      body: JSON.stringify({ lineId }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Backend API error:', {
        status: response.status,
        error: errorData,
      });
      return NextResponse.json(
        { error: 'Failed to remove item from cart' },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Error in cart remove-item route:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
