"use client";

import React, { createContext, useState, useContext, useEffect, useRef, useMemo, useCallback } from "react";
import api, { clearLogoutInProgress, markLogoutInProgress, clearCachedToken } from "@/services/api";
import { publicApiUrl, PUBLIC_API_URL } from "@/config/domains";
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
  // Bootstrap gate: false while the one-shot silent refresh (below, after
  // login's declaration) is restoring a possibly-alive session.
  const [bootstrapped, setBootstrapped] = useState(!!initialTokenValid);
  // Tracks the last token persisted to the SSR session cookie. login() is the
  // SINGLE owner of session-cookie writes — no caller may POST
  // /api/auth/session directly (forgotten writes caused the OTP/profile
  // bounce loops). The ref makes repeat calls with the same token idempotent.

  // Mocked dev loop (`npm run dev:mocked`): behave as the demo account with
  // zero clicks. Strictly gated on the public dev-only flag — real flows
  // untouched. The mock token carries a far-future exp so the expiry
  // auto-clear below never fires on it (no set/clear loop).
  const MOCKED = process.env.NEXT_PUBLIC_MOCKED === '1';
  useEffect(() => {
    if (!MOCKED || user || isLoading || loginInProgressRef.current) return;
    let cancelled = false;
    // Dynamic import: the mock store never enters the production bundle.
    void import("@/mocks/social-mock").then(({ mockUser, MOCK_TOKEN }) => {
      if (cancelled) return;
      setUser(mockUser);
      setAccessToken(MOCK_TOKEN);
      lastPersistedTokenRef.current = MOCK_TOKEN;
    });
    return () => {
      cancelled = true;
    };
  }, [MOCKED, user, isLoading]);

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
    // While the bootstrap refresh is still in flight, stay in loading so
    // guards don't bounce to login before the restore attempt resolves.
    if (bootstrapped) setIsLoading(false);
  }, [initialSession, initialTokenValid, bootstrapped]); // eslint-disable-line react-hooks/exhaustive-deps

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
        clearCachedToken();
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

  // Bootstrap silent refresh: the SSR session cookie carries the 15-min
  // ACCESS token, so a browser return after the tab was closed (>15 min)
  // hydrates with NO session even though the 30-day refreshToken cookie on
  // the API domain is perfectly alive. Before any guard can bounce to
  // login, attempt ONE quiet refresh and restore the session from it.
  // Only a provably-dead refresh (401) leaves the user signed out.
  // Runs AFTER login's declaration (needs the callback); flipping the
  // bootstrapped flag happens only after login() resolves so AuthGuard
  // never sees loading=false mid-restore.
  useEffect(() => {
    if (bootstrapped || MOCKED) {
      setBootstrapped(true);
      return;
    }
    let cancelled = false;
    (async () => {
      const apiUrl = publicApiUrl() || PUBLIC_API_URL;
      let newToken: string | null = null;
      if (apiUrl) {
        try {
          const res = await fetch(`${apiUrl}/api/auth/refresh`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
          });
          if (res.ok) {
            const data = await res.json().catch(() => null);
            const t = (data?.accessToken as string | undefined) ?? null;
            if (t && !isJwtExpired(t)) newToken = t;
          }
        } catch {
          /* network trouble — resolve as signed out, next load retries */
        }
      }
      if (cancelled) return;
      if (newToken) {
        try {
          await login(newToken);
        } catch {
          /* stays signed out */
        }
      }
      setBootstrapped(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [bootstrapped, MOCKED, login]);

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

  // Proactive session refresh: rotate the 15-min access token on a 12-min
  // cadence INSTEAD of waiting for 401s. Reactive-only refreshing meant
  // every expiry fanned out N concurrent refreshes (one per in-flight
  // request/tab) — the rotation race that logged users out. One scheduled
  // refresh per tab + server-side rotation grace = week-long sessions.
  // Failures here are silent by design: polls/interceptor retry, and only
  // a provably-dead session (explicit 401) ever logs out.
  const lastProactiveRef = useRef(0);
  const doProactiveRefresh = useCallback(async () => {
    if (typeof window === "undefined" || loginInProgressRef.current) return;
    lastProactiveRef.current = Date.now();
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
      if (!apiUrl) return;
      const res = await fetch(`${apiUrl}/api/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) return; // transient (429/5xx) or dead — interceptor owns 401s
      const data = await res.json().catch(() => null);
      const t = data?.accessToken as string | undefined;
      if (t && !isJwtExpired(t)) setAccessToken(t);
    } catch {
      /* network blip — next tick retries */
    }
  }, []);
  useEffect(() => {
    if (!user || MOCKED) return undefined;
    // Access tokens live 15m; refreshing every 10m keeps the drift window
    // (interval + tick latency) comfortably below expiry so the reactive
    // 401 path — and its multi-second retry ladder — should never engage.
    const id = window.setInterval(() => {
      void doProactiveRefresh();
    }, 10 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastProactiveRef.current > 9 * 60 * 1000) {
        void doProactiveRefresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, MOCKED, doProactiveRefresh]);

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
