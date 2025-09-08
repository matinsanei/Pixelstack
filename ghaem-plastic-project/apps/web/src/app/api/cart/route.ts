import { NextRequest, NextResponse } from 'next/server';

// Backend runs on port 3000
const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function GET(request: NextRequest) {
  // Set cache headers for better performance
  const headers = new Headers({
    'Cache-Control': 'no-store',
    'Expires': '0',
  });
  try {
    // Get checkoutId from cookies
    const checkoutId = request.cookies.get('checkoutId')?.value;
    
    if (!checkoutId) {
      return NextResponse.json(
        { error: 'No active cart found' },
        { 
          status: 404,
          headers: headers
        }
      );
    }

    // Forward the request to the backend API
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    const response = await fetch(`${API_BASE_URL}/api/cart`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `checkoutId=${checkoutId}`,
      },
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      if (response.status === 404) {
        return NextResponse.json(
          { error: 'Cart not found' },
          { status: 404 }
        );
      }
      const errorData = await response.text();
      console.error('Backend API error:', {
        status: response.status,
        error: errorData,
      });
      return NextResponse.json(
        { error: 'Failed to fetch cart' },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Error in cart route:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
