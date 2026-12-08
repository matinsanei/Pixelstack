import { NextResponse } from "next/server";
import { MOCK_TOKEN, mockUser } from "@/mocks/social-mock";

/**
 * Mock-only auth user endpoint for `npm run dev:mocked`.
 * The real /api/auth/me lives on custom-api; this route exists solely so
 * the login() flow resolves against the Next server in mocked mode.
 * 503 unless NEXT_PUBLIC_MOCKED=1.
 */
export async function GET() {
  if (process.env.NEXT_PUBLIC_MOCKED !== "1") {
    return NextResponse.json({ user: null }, { status: 503 });
  }
  return NextResponse.json({ user: { ...mockUser, _mockToken: MOCK_TOKEN } });
}
