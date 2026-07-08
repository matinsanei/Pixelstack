import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Link, Navigate } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import { Settings, Globe, Rocket, Database } from "lucide-react";

import AdminSettings from "pages/admin-settings";
import Login from "pages/Login";
import Setup from "pages/Setup";
import FirstAdmin from "pages/FirstAdmin";
import NotFound from "pages/NotFound";

const AdminDashboard = () => {
  const [logoSrc, setLogoSrc] = useState("/pixelstack-logo.png");

  const handleLogoError = () => {
    setLogoSrc("https://artemis.pixelstack.cloud/logo.png");
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

      <div className="relative z-10 w-full max-w-2xl">
        <div className="flex items-center justify-center gap-4 mb-2">
          <img
            src={logoSrc}
            alt="PixelStack"
            className="h-18 w-18 object-contain rounded-xl"
            onError={handleLogoError}
          />
          <h1 className="text-3xl font-semibold text-white tracking-tight">
            Admin Console
          </h1>
        </div>

        <p className="text-neutral-500 text-sm mb-12 text-center">
          PixelStack Lite — Platform Administration
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/settings"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Settings className="w-8 h-8 text-indigo-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Settings</h2>
            <p className="text-neutral-500 text-sm">Platform configuration, API tokens & account settings</p>
          </Link>

          <a href="https://artemis.pixelstack.cloud" target="_blank" rel="noopener noreferrer"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-purple-500/30 transition-all"
          >
            <Rocket className="w-8 h-8 text-purple-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Artemis</h2>
            <p className="text-neutral-500 text-sm">Visual component builder, AI code generation & design studio</p>
          </a>

          <a href="https://cms.pixelstack.cloud/admin" target="_blank" rel="noopener noreferrer"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-blue-500/30 transition-all"
          >
            <Database className="w-8 h-8 text-blue-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Strapi CMS</h2>
            <p className="text-neutral-500 text-sm">Content management, page layouts & media library</p>
          </a>

          <a href="https://pixelstack.cloud" target="_blank" rel="noopener noreferrer"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-emerald-500/30 transition-all"
          >
            <Globe className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Website</h2>
            <p className="text-neutral-500 text-sm">Live storefront preview & customer-facing pages</p>
          </a>
        </div>
      </div>
    </div>
  );
};

const ProtectedRoute = ({ children }) => {
  const [authState, setAuthState] = useState('checking');

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const API_URL = import.meta.env.VITE_ADMIN_API_URL || 'http://api.pixelstack.cloud';
        const res = await fetch(`${API_URL}/api/auth/me`, { credentials: 'include' });
        const data = await res.json();
        if (res.ok && data.success) {
          setAuthState('authenticated');
        } else {
          setAuthState('unauthenticated');
        }
      } catch {
        setAuthState('unauthenticated');
      }
    };
    checkAuth();
  }, []);

  if (authState === 'checking') {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-pulse text-neutral-500 text-sm">Verifying session...</div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <Navigate to="/login" replace />;
  }

  return children;
};

const Routes = () => {
  return (
    <BrowserRouter
      basename="/"
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ErrorBoundary>
        <ScrollToTop />
        <RouterRoutes>
          <Route path="/setup" element={<Setup />} />
          <Route path="/first-admin" element={<FirstAdmin />} />
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><AdminSettings /></ProtectedRoute>} />
          <Route path="*" element={<ProtectedRoute><NotFound /></ProtectedRoute>} />
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;
