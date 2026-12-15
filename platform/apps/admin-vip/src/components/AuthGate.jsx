import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getAccessToken, removeAccessToken } from 'services/authStore';
import { Hexagon } from 'lucide-react';

const API_URL = import.meta.env.VITE_ADMIN_API_URL || '';

const AuthGate = ({ children }) => {
  const [state, setState] = useState('loading');
  const { pathname } = useLocation();

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const token = getAccessToken();

      // Step 1: Check if setup is needed
      try {
        const setupRes = await fetch(`${API_URL}/api/auth/setup/status`, {
          credentials: 'include',
        });
        if (!setupRes.ok) throw new Error('Setup status check failed');
        const setupData = await setupRes.json();

        if (cancelled) return;

        if (setupData.setupRequired) {
          setState('needs-setup');
          return;
        }
      } catch {
        // If setup/status fails (server down), fall through to token check
      }

      if (cancelled) return;

      // Step 2: If no token, redirect to login
      if (!token) {
        setState('unauthenticated');
        return;
      }

      // Step 3: Verify token with /me
      try {
        const meRes = await fetch(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        });

        if (cancelled) return;

        if (meRes.ok) {
          const meData = await meRes.json();
          if (cancelled) return;
          if (meData.success) {
            setState('authenticated');
            return;
          }
        } else if (meRes.status === 401 || meRes.status === 403) {
          removeAccessToken();
        }
      } catch {
        // network error — token invalid
      }

      if (cancelled) return;
      setState('unauthenticated');
    };

    check();
    return () => { cancelled = true; };
  }, [pathname]);

  if (state === 'loading') {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <Hexagon className="w-8 h-8 text-indigo-400 animate-spin mx-auto mb-4" />
          <p className="text-neutral-500 text-sm">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (state === 'needs-setup') {
    return <Navigate to="/first-admin" replace />;
  }

  if (state === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default AuthGate;
