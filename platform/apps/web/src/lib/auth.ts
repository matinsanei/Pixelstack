// apps/web/src/lib/auth.ts
import 'server-only';
// Removed React cache to ensure session reflects latest cookies per request
import { headers } from 'next/headers';
import type { User } from '@/types';
import { logger } from './logger';

// --- انواع داده ---
export interface ServerSession {
  user: User;
  accessToken: string;
  isCurrent: boolean;
  authMethod: string;
}

const API_BASE_URL = process.env.API_BASE_URL || 'http://custom-api:3000';

export const getServerSession = async (): Promise<ServerSession | null> => {
  logger.log("🟢 [Auth Server]: Attempting to retrieve server session via HTTP fetch...");
  
  try {
    const cookieHeader = (await headers()).get("cookie");
    if (!cookieHeader) {
      logger.log("🟡 [Auth Server]: No cookie found for fetch.");
      return null;
    }

    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: "POST",
      headers: { 'Cookie': cookieHeader },
      cache: "no-store",
    });

    if (!response.ok) {
      logger.log(`🟡 [Auth Server]: HTTP Token refresh failed with status ${response.status}.`);
      return null;
    }
    
    const { accessToken } = await response.json();
    if (!accessToken) return null;

    const userResponse = await fetch(`${API_BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    if (!userResponse.ok) return null;
    
    const { user }: { user: User } = await userResponse.json();
    if (!user) return null;

    const session: ServerSession = { 
      user, 
      accessToken, 
      isCurrent: true, // Assuming the fetched session is the current one
      authMethod: 'token' // Default auth method; adjust based on API response if needed
    };
    
    logger.log(`✅ [Auth Server]: Session successfully retrieved via HTTP for user: ${user.authMethods?.email?.email}`);
    return session;

  } catch (error: unknown) {
    console.error("🔴 [Auth Server]: A fetch error occurred during session retrieval.", error);
    return null;
  }
};