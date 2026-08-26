"use client";

import React, { createContext, useState, useContext, useEffect, useRef, useMemo, useCallback } from "react";
import api, { clearLogoutInProgress, markLogoutInProgress } from "@/services/api";
import type { User } from '@/shared/types';
import { logger } from '@/lib/logger';
import { isJwtExpired } from '@/lib/jwt';

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  logout: () => Promise<void>;
  updateUser: (updatedUserData: Partial<User>) => void;
  login: (accessToken: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: React.ReactNode;
  initialSession?: { user: User; accessToken: string } | null;
}

const logStyle = "color: #4F46E5; font-weight: bold;";

export const AuthProvider: React.FC<AuthProviderProps> = ({ children, initialSession = null }) => {
  // Validate initialSession token before trusting it (prevents expired-token loop)
  const initialTokenValid = initialSession?.accessToken ? !isJwtExpired(initialSession.accessToken) : false;
  const [user, setUser] = useState<User | null>(initialTokenValid ? initialSession!.user : null);
  const [accessToken, setAccessToken] = useState<string | null>(initialTokenValid ? initialSession!.accessToken : null);
  const [isLoading, setIsLoading] = useState(true);
  const hydratedRef = useRef(false);

  // If server sent an expired token, clear the stale session-token cookie immediately
  useEffect(() => {
    if (initialSession?.accessToken && isJwtExpired(initialSession.accessToken)) {
      logger.log(`%c[AuthProvider] Initial token expired — clearing stale session.`, logStyle);
      fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    }
  }, []); // run once

  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      if (initialTokenValid) {
        logger.log(`%c[AuthProvider] Hydrated with user: ${initialSession!.user._id}`, logStyle);
      } else {
        logger.log(`%c[AuthProvider] Hydrated without an active session.`, logStyle);
      }
    } else if (initialSession?.user && !user && initialTokenValid) {
      logger.log(`%c[AuthProvider] Server provided session upgrade (was logged out client-side).`, logStyle);
      setUser(initialSession.user);
      setAccessToken(initialSession.accessToken);
    }
    setIsLoading(false);
  }, [initialSession, initialTokenValid]);

  useEffect(() => {
    if (accessToken && !isJwtExpired(accessToken)) {
      logger.log("%c[AuthProvider] Access Token set. Configuring API headers.", logStyle);
      api.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;
    } else {
      if (accessToken && isJwtExpired(accessToken)) {
        logger.log("%c[AuthProvider] Access Token expired — clearing header and session.", logStyle);
        // auto-clear expired token to break infinite redirect loop
        setAccessToken(null);
        setUser(null);
        fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
      } else {
        logger.log("%c[AuthProvider] Access Token cleared. Removing API authorization header.", logStyle);
      }
      delete api.defaults.headers.common["Authorization"];
    }
  }, [accessToken]);

  const login = useCallback(async (accessToken: string) => {
    logger.log("%c[AuthProvider] Login process started...", logStyle);
    clearLogoutInProgress();
    setIsLoading(true);
    try {
      setAccessToken(accessToken);

      // Set session cookie on frontend domain for SSR
      await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
      });

      const apiUrl = typeof window !== 'undefined'
        ? (process.env.NEXT_PUBLIC_API_URL || '')
        : (process.env.API_BASE_URL || 'http://custom-api:3000');

      const userResponse = await fetch(`${apiUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });

      if (!userResponse.ok) {
        throw new Error('Failed to fetch user data');
      }

      const { user }: { user: User } = await userResponse.json();
      if (!user) {
        throw new Error('No user data returned');
      }

      setUser(user);
      logger.log(`%c[AuthProvider] Login successful for user: ${user._id}`, logStyle);
    } catch (error: unknown) {
      console.error("%c[AuthProvider] Login failed.", logStyle, error);
      setAccessToken(null);
      setUser(null);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    logger.log("%c[AuthProvider] Logout process started...", logStyle);
    markLogoutInProgress();
    setUser(null);
    setAccessToken(null);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
        credentials: "include",
      });
      await fetch("/api/auth/session", { method: "DELETE" });
      logger.log("%c[AuthProvider] Logout API call successful. Server-side cookie should be cleared.", logStyle);
    } catch (error) {
      console.error("[AuthProvider] Logout API call failed, but proceeding with client-side cleanup.", error);
    } finally {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('cart-updated'));
      }
      logger.log("%c[AuthProvider] Forcing full page reload to clear session.", logStyle);
      window.location.href = '/auth?reason=logout';
    }
  }, []);

  const updateUser = useCallback((updatedUserData: Partial<User>) => {
    logger.log("%c[AuthProvider] Updating user state locally with:", logStyle, updatedUserData);
    setUser((prevUser) => prevUser ? { ...prevUser, ...updatedUserData } : null);
  }, []);

  const value = useMemo(() => ({
    user,
    accessToken,
    isLoading,
    logout,
    updateUser,
    login,
  }), [user, accessToken, isLoading, logout, updateUser, login]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
