import React, { createContext, useContext, useState, useEffect } from 'react';

// Mock admin credentials (development only). To switch to a real auth system, replace this logic.
const MOCK_ADMIN_USER = process.env.REACT_APP_MOCK_ADMIN_USER || 'admin';
const MOCK_ADMIN_PASS = process.env.REACT_APP_MOCK_ADMIN_PASS || 'ignite123';

type AuthContextType = {
  isAdmin: boolean;
  signIn: (username: string, password: string) => Promise<{ ok: boolean; message?: string }>;
  signOut: () => void;
  lockedUntil: number | null;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAdmin, setIsAdmin] = useState<boolean>(() => !!(typeof window !== 'undefined' && localStorage.getItem('ignitestack:isAdmin') === 'true'));
  const [failedAttempts, setFailedAttempts] = useState<number>(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  useEffect(() => {
    if (lockedUntil && Date.now() > lockedUntil) {
      setLockedUntil(null);
      setFailedAttempts(0);
    }
  }, [lockedUntil]);

  const signIn = async (username: string, password: string) => {
    // Basic lockout policy: 5 attempts -> lock 60 seconds
    if (lockedUntil && Date.now() < lockedUntil) {
      return { ok: false, message: `Locked until ${new Date(lockedUntil).toLocaleTimeString()}` };
    }

    // Strict matching (mock). DO NOT log password.
    if (username === MOCK_ADMIN_USER && password === MOCK_ADMIN_PASS) {
      setIsAdmin(true);
      localStorage.setItem('ignitestack:isAdmin', 'true');
      setFailedAttempts(0);
      setLockedUntil(null);
      // Broadcast auth change so other parts of the app can react immediately
      try { window.dispatchEvent(new CustomEvent('ignitestack:auth-change', { detail: { isAdmin: true } })); } catch (e) {}
      return { ok: true };
    }

    const attempts = failedAttempts + 1;
    setFailedAttempts(attempts);
    if (attempts >= 5) {
      const until = Date.now() + 60 * 1000; // lock for 1 minute
      setLockedUntil(until);
      return { ok: false, message: 'Too many attempts. Locked for 1 minute.' };
    }

    return { ok: false, message: 'Invalid credentials.' };
  };

  const signOut = () => {
    setIsAdmin(false);
    localStorage.removeItem('ignitestack:isAdmin');
  };

  return <AuthContext.Provider value={{ isAdmin, signIn, signOut, lockedUntil }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

// Helper to check admin state without React (safe for use in non-react modules)
export function isAdminStored(): boolean {
  return typeof window !== 'undefined' && localStorage.getItem('ignitestack:isAdmin') === 'true';
}
