import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_URL, proxyHeaders } from '../../cart/_helpers';

export async function GET(request: NextRequest) {
  try {
    const response = await fetch(`${API_BASE_URL}/api/payments/gateways`, {
      headers: proxyHeaders(request),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch gateways' }, { status: 500 });
  }
}
