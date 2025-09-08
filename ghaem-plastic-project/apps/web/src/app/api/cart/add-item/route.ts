import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { variantId, quantity, channel } = body;

    if (!variantId || !quantity || !channel) {
      return NextResponse.json(
        { error: 'Missing required fields: variantId, quantity, channel' },
        { status: 400 }
      );
    }

    // Forward the request to the backend API
    const response = await fetch(`${API_BASE_URL}/api/cart/add-item`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': request.headers.get('cookie') || '',
      },
      body: JSON.stringify({ variantId, quantity, channel }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Backend API error:', {
        status: response.status,
        error: errorData,
      });
      return NextResponse.json(
        { error: 'Failed to add item to cart' },
        { status: response.status }
      );
    }

    const data = await response.json();
    
    // Set the checkoutId cookie if provided
    const responseHeaders = new Headers();
    if (data.checkoutId) {
      responseHeaders.set('Set-Cookie', `checkoutId=${data.checkoutId}; Path=/; HttpOnly; SameSite=Lax`);
    }

    return NextResponse.json(data, { 
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Error in cart add-item route:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
