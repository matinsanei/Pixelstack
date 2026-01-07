import { NextRequest, NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

// Backend runs on port 3000
const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { deliveryMethodId } = body;

    logger.log('Update delivery method request body:', body);

    if (!deliveryMethodId) {
      return NextResponse.json(
        { error: 'Missing required field: deliveryMethodId' },
        { status: 400 }
      );
    }

    // Get checkoutId from cookies
    const checkoutId = request.cookies.get('checkoutId')?.value;
    logger.log('CheckoutId from cookies:', checkoutId);
    
    if (!checkoutId) {
      return NextResponse.json(
        { error: 'No active cart found' },
        { status: 404 }
      );
    }

    const requestBody = { deliveryMethodId };
    logger.log('Sending request to backend:', {
      url: `${API_BASE_URL}/api/cart/delivery-method`,
      body: requestBody,
      checkoutId
    });

    // Forward the request to the backend API
    const response = await fetch(`${API_BASE_URL}/api/cart/delivery-method`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': `checkoutId=${checkoutId}`,
      },
      body: JSON.stringify(requestBody),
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
        url: `${API_BASE_URL}/api/cart/delivery-method`
      });
      
      return NextResponse.json(
        { error: `Backend error: ${response.status} - ${JSON.stringify(errorData)}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    logger.log('Backend success response:', data);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Error in cart delivery-method route:', error);
    return NextResponse.json(
      { error: `Internal server error: ${error instanceof Error ? error.message : 'Unknown error'}` },
      { status: 500 }
    );
  }
}
