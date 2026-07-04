import React, { useState } from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Link } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import { Settings, Palette } from "lucide-react";

import AdminSettings from "pages/admin-settings";
import Login from "pages/Login";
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link to="/settings"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Settings className="w-8 h-8 text-indigo-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Settings</h2>
            <p className="text-neutral-500 text-sm">Platform configuration, tokens & account</p>
          </Link>

          <a href="http://localhost:4029" target="_blank" rel="noopener noreferrer"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Palette className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">وبسایت</h2>
            <p className="text-neutral-500 text-sm">مشاهده وبسایت زنده</p>
          </a>
        </div>
      </div>
    </div>
  );
};

const Routes = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('pixelstack_admin_token') : null;

  return (
    <BrowserRouter
      basename="/admin-panel"
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ErrorBoundary>
        <ScrollToTop />
        <RouterRoutes>
          <Route path="/login" element={<Login />} />

          {!token ? (
            <Route path="*" element={<Login />} />
          ) : (
            <>
              <Route path="/" element={<AdminDashboard />} />
              <Route path="/settings" element={<AdminSettings />} />
              <Route path="*" element={<NotFound />} />
            </>
          )}
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;
