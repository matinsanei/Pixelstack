import { NextRequest, NextResponse } from 'next/server';
import { API_BASE_URL, proxyHeaders } from '../../cart/_helpers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const response = await fetch(`${API_BASE_URL}/api/payments/checkout`, {
      method: 'POST',
      headers: proxyHeaders(request),
      body: JSON.stringify(body),
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    return NextResponse.json({ error: 'Payment checkout failed' }, { status: 500 });
  }
}
