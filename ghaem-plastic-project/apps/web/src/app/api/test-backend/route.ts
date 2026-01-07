import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export async function GET() {
  try {
    logger.log('Testing backend connectivity to:', API_BASE_URL);
    
    const response = await fetch(`${API_BASE_URL}/api/cart`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    logger.log('Backend test response status:', response.status);
    
    if (!response.ok) {
      return NextResponse.json(
        { 
          error: 'Backend is not accessible',
          status: response.status,
          url: `${API_BASE_URL}/api/cart`
        },
        { status: 503 }
      );
    }

    const data = await response.json();
    return NextResponse.json({
      message: 'Backend is accessible',
      status: response.status,
      data: data
    });
  } catch (error) {
    console.error('Backend connectivity test failed:', error);
    return NextResponse.json(
      { 
        error: 'Backend connectivity test failed',
        message: error instanceof Error ? error.message : 'Unknown error',
        url: `${API_BASE_URL}/api/cart`
      },
      { status: 503 }
    );
  }
}

