import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function POST(request: NextRequest) {
  try {
    // Get checkoutId from cookies
    const checkoutId = request.cookies.get('checkoutId')?.value;
    
    if (!checkoutId) {
      return NextResponse.json(
        { error: 'No active cart found' },
        { status: 404 }
      );
    }

    // Forward the request to the backend API
    const response = await fetch(`${API_BASE_URL}/api/cart/clear`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `checkoutId=${checkoutId}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Backend API error:', {
        status: response.status,
        error: errorData,
      });
      return NextResponse.json(
        { error: 'Failed to clear cart' },
        { status: response.status }
      );
    }

    const data = await response.json();
    
    // Clear the checkoutId cookie
    const responseHeaders = new Headers();
    responseHeaders.set('Set-Cookie', 'checkoutId=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    
    return NextResponse.json(data, { 
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('Error in cart clear route:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
