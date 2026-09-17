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
  // Prevents a race where login() is still in-flight while a redirect fires,
  // causing the dashboard SSR to see an unauthenticated request mid-flight.
  const loginInProgressRef = useRef(false);
  const lastPersistedTokenRef = useRef<string | null>(null);
  // Tracks the last token persisted to the SSR session cookie. login() is the
  // SINGLE owner of session-cookie writes — no caller may POST
  // /api/auth/session directly (forgotten writes caused the OTP/profile
  // bounce loops). The ref makes repeat calls with the same token idempotent.

  // If server sent an expired token, clear the stale session-token cookie immediately.
  // Run only once — avoids a re-render cascade from DELETE triggering a re-fetch.
  useEffect(() => {
    if (initialSession?.accessToken && isJwtExpired(initialSession.accessToken)) {
      logger.log(`%c[AuthProvider] Initial token expired — clearing stale session.`, logStyle);
      fetch('/api/auth/session', { method: 'DELETE' }).catch(() => { });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Hydration effect: runs once on mount and whenever the server re-renders
  // a new initialSession (locale change, hard refresh, etc.).
  // IMPORTANT: setIsLoading(false) must be called unconditionally so the app
  // never hangs in an endless loading state if the server session is null.
  useEffect(() => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      if (initialTokenValid) {
        logger.log(`%c[AuthProvider] Hydrated with user: ${initialSession!.user._id}`, logStyle);
      } else {
        logger.log(`%c[AuthProvider] Hydrated without an active session.`, logStyle);
      }
    } else if (initialSession?.user && !user && initialTokenValid) {
      // Server managed to provide a session upgrade (e.g. cookie set between
      // two SSR cycles). Accept it, but only if we don't already have a user
      // (loginInProgress means the client just logged in — don't overwrite).
      if (!loginInProgressRef.current) {
        logger.log(`%c[AuthProvider] Server provided session upgrade (was logged out client-side).`, logStyle);
        setUser(initialSession.user);
        setAccessToken(initialSession.accessToken);
      }
    }
    setIsLoading(false);
  }, [initialSession, initialTokenValid]); // eslint-disable-line react-hooks/exhaustive-deps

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
        lastPersistedTokenRef.current = null;
        fetch('/api/auth/session', { method: 'DELETE' }).catch(() => { });
      } else {
        logger.log("%c[AuthProvider] Access Token cleared. Removing API authorization header.", logStyle);
      }
      delete api.defaults.headers.common["Authorization"];
    }
  }, [accessToken]);

  const login = useCallback(async (accessToken: string) => {
    if (loginInProgressRef.current) {
      logger.log("%c[AuthProvider] Login already in progress, skipping duplicate call.", logStyle);
      return;
    }

    loginInProgressRef.current = true;
    logger.log("%c[AuthProvider] Login process started...", logStyle);
    clearLogoutInProgress();
    setIsLoading(true);
    try {
      setAccessToken(accessToken);

      // SINGLE OWNERSHIP: the SSR session cookie (`session-token`, read by
      // getServerSession) is written ONLY here. Every auth flow (password,
      // OTP, complete-profile, Google) funnels through login(), so no flow
      // can forget it — that forgotten write was the dashboard bounce loop.
      // Idempotent per token: StrictMode double-effects and retries are safe.
      if (lastPersistedTokenRef.current !== accessToken) {
        const sessionRes = await fetch('/api/auth/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken }),
        });
        if (!sessionRes.ok) {
          throw new Error('Failed to persist session');
        }
        lastPersistedTokenRef.current = accessToken;
      }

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
      // Give React enough time to flush state+render before unlocking
      setTimeout(() => {
        loginInProgressRef.current = false;
      }, 100);
    }
  }, []);

  const logout = useCallback(async () => {
    logger.log("%c[AuthProvider] Logout process started...", logStyle);
    markLogoutInProgress();
    setUser(null);
    setAccessToken(null);
    lastPersistedTokenRef.current = null;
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
