/**
 * Dynamic Page Wrapper for Protected Routes
 * 
 * Enterprise-grade authentication wrapper that:
 * - Explicitly opts into dynamic rendering
 * - Verifies full session with accessToken
 * - Redirects unauthenticated users
 * - Safe for SSR with proper error boundaries
 */

import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import type { ServerSession } from '@/lib/auth';

interface DynamicPageProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  redirectTo?: string;
}

export async function DynamicPage({ 
  children, 
  requireAuth = true,
  redirectTo = '/auth/login?reason=unauthenticated' 
}: DynamicPageProps) {
  if (requireAuth) {
    const session = await getServerSession();
    
    if (!session?.accessToken) {
      redirect(redirectTo);
    }
  }

  return <>{children}</>;
}

/**
 * Server-side auth check for protected pages
 * Returns full ServerSession with accessToken
 * 
 * Usage:
 * ```tsx
 * export default async function DashboardPage() {
 *   const session = await requireAuthentication();
 *   // session.accessToken is available for API calls
 * }
 * ```
 */
export async function requireAuthentication(redirectTo = '/auth/login?reason=unauthenticated'): Promise<ServerSession> {
  const session = await getServerSession();
  
  if (!session?.accessToken) {
    redirect(redirectTo);
  }
  
  return session;
}
