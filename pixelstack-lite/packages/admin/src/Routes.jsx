import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Link, Navigate } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import { Settings, Globe, Rocket, Database } from "lucide-react";
import { getAccessToken } from "services/authStore";

import AdminSettings from "pages/admin-settings";
import Login from "pages/Login";
import Setup from "pages/Setup";
import FirstAdmin from "pages/FirstAdmin";
import NotFound from "pages/NotFound";

const API_URL = import.meta.env.VITE_ADMIN_API_URL || 'http://api.pixelstack.cloud';

const AdminDashboard = () => {
  const [logoSrc, setLogoSrc] = useState("/pixelstack-logo.png");

  const handleLogoError = () => {
    setLogoSrc("https://artemis.pixelstack.cloud/logo.png");
  };

  const cards = [
    {
      to: "/settings",
      icon: Settings,
      color: "indigo",
      title: "Settings",
      desc: "Platform configuration, API tokens & account settings",
    },
    {
      href: "https://artemis.pixelstack.cloud",
      icon: Rocket,
      color: "purple",
      title: "Artemis",
      desc: "Visual component builder, AI code generation & design studio",
    },
    {
      href: "https://cms.pixelstack.cloud/admin",
      icon: Database,
      color: "blue",
      title: "Strapi CMS",
      desc: "Content management, page layouts & media library",
    },
    {
      href: "https://pixelstack.cloud",
      icon: Globe,
      color: "emerald",
      title: "Website",
      desc: "Live storefront preview & customer-facing pages",
    },
  ];

  const colorMap = {
    indigo: { icon: "text-indigo-400", bg: "bg-indigo-500/20", border: "border-indigo-500/20", hoverBorder: "hover:border-indigo-500/50", glow: "group-hover:shadow-indigo-500/20" },
    purple: { icon: "text-purple-400", bg: "bg-purple-500/20", border: "border-purple-500/20", hoverBorder: "hover:border-purple-500/50", glow: "group-hover:shadow-purple-500/20" },
    blue: { icon: "text-blue-400", bg: "bg-blue-500/20", border: "border-blue-500/20", hoverBorder: "hover:border-blue-500/50", glow: "group-hover:shadow-blue-500/20" },
    emerald: { icon: "text-emerald-400", bg: "bg-emerald-500/20", border: "border-emerald-500/20", hoverBorder: "hover:border-emerald-500/50", glow: "group-hover:shadow-emerald-500/20" },
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6 sm:p-10 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.04),transparent_50%)]" />

      <div className="relative z-10 w-full max-w-3xl">
        <div className="flex items-center justify-center gap-3 mb-3">
          <img
            src={logoSrc}
            alt="PixelStack"
            className="h-12 w-12 object-contain"
            onError={handleLogoError}
          />
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Admin Console
          </h1>
        </div>

        <p className="text-neutral-500 text-sm mb-10 text-center">
          PixelStack Lite — Platform Administration
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {cards.map((card) => {
            const c = colorMap[card.color];
            const Tag = card.to ? Link : "a";
            const props = card.to ? { to: card.to } : { href: card.href, target: "_blank", rel: "noopener noreferrer" };

            return (
              <Tag
                key={card.title}
                {...props}
                className={`group relative bg-white/[0.02] border border-white/[0.06] rounded-2xl p-7 transition-all duration-300 hover:bg-white/[0.05] ${c.hoverBorder} hover:shadow-lg ${c.glow} cursor-pointer`}
              >
                <div className="flex items-start gap-5">
                  <div className={`shrink-0 w-12 h-12 rounded-xl ${c.bg} ${c.border} flex items-center justify-center transition-colors group-hover:scale-105`}>
                    <card.icon className={`w-5 h-5 ${c.icon}`} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-white font-medium text-base mb-1">{card.title}</h2>
                    <p className="text-neutral-500 text-sm leading-relaxed">{card.desc}</p>
                  </div>
                </div>
              </Tag>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const AuthGate = ({ children }) => {
  const [state, setState] = useState('checking');

  useEffect(() => {
    const check = async () => {
      const token = getAccessToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      try {
        const res = await fetch(`${API_URL}/api/auth/setup/status`, {
          credentials: 'include',
          headers,
        });
        const data = await res.json();
        if (data.success && data.setupRequired) {
          setState('needs-setup');
          return;
        }
      } catch {
        // API unreachable
      }

      try {
        const res = await fetch(`${API_URL}/api/auth/me`, {
          credentials: 'include',
          headers,
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setState('authenticated');
        } else {
          setState('unauthenticated');
        }
      } catch {
        setState('unauthenticated');
      }
    };
    check();
  }, []);

  if (state === 'checking') {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="animate-pulse text-neutral-500 text-sm">Loading...</div>
      </div>
    );
  }

  if (state === 'needs-setup') return <Navigate to="/first-admin" replace />;
  if (state === 'unauthenticated') return <Navigate to="/login" replace />;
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
          <Route path="/first-admin" element={<FirstAdmin />} />
          <Route path="/setup" element={<Setup />} />
          <Route path="/login" element={<Login />} />

          <Route path="/" element={<AuthGate><AdminDashboard /></AuthGate>} />
          <Route path="/settings" element={<AuthGate><AdminSettings /></AuthGate>} />
          <Route path="*" element={<AuthGate><NotFound /></AuthGate>} />
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;
