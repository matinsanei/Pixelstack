import React, { useState } from "react";
import { BrowserRouter, Routes as RouterRoutes, Route, Link } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
import { MessageSquare, Ticket, Package, Settings, Activity } from "lucide-react";

// -- Vital Pages (keep) --
import CommentManagement from "pages/comment-management";
import TicketManagement from "pages/ticket-management";
import ProductCreationManagement from "pages/product-creation-management";
import ApiTest from "pages/ApiTest";
import AdminSettings from "pages/admin-settings";
import Login from "pages/Login";
import NotFound from "pages/NotFound";

// ----------------------------------------------------------------------
// Admin Dashboard – Launcher for the real tools
// ----------------------------------------------------------------------
const AdminDashboard = () => {
  const [logoSrc, setLogoSrc] = useState("https://artemis.pixelstack.cloud/logo.png");

  const handleLogoError = () => {
    // If the local file fails (likely in dev), fallback to Artemis hosted logo
    setLogoSrc("https://artemis.pixelstack.cloud/logo.png");
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

      <div className="relative z-10 w-full max-w-4xl">
        {/* ── Title with Logo ── */}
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
          Operational command center for PixelStack Enterprise
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/comment-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <MessageSquare className="w-8 h-8 text-indigo-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Comments</h2>
            <p className="text-neutral-500 text-sm">Moderate & respond to customer reviews</p>
          </Link>

          <Link to="/ticket-management"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Ticket className="w-8 h-8 text-emerald-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Tickets</h2>
            <p className="text-neutral-500 text-sm">Support requests & helpdesk queue</p>
          </Link>

          <Link to="/dashboard/products/add"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Package className="w-8 h-8 text-amber-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Products</h2>
            <p className="text-neutral-500 text-sm">Create & edit product listings</p>
          </Link>

          <Link to="/admin-settings"
            className="group bg-white/[0.03] border border-white/10 rounded-xl p-6 backdrop-blur-sm hover:bg-white/[0.06] hover:border-indigo-500/30 transition-all"
          >
            <Settings className="w-8 h-8 text-neutral-400 mb-4" />
            <h2 className="text-white font-medium mb-1">Settings</h2>
            <p className="text-neutral-500 text-sm">Platform configuration & tokens</p>
          </Link>
        </div>

        <div className="mt-8 text-center">
          <Link to="/api-test"
            className="inline-flex items-center gap-2 text-xs text-neutral-600 hover:text-neutral-400 transition-colors"
          >
            <Activity className="w-3 h-3" /> API Diagnostics
          </Link>
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------
// Routes Configuration
// ----------------------------------------------------------------------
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
          {/* Public */}
          <Route path="/login" element={<Login />} />

          {/* Protected routes */}
          {!token ? (
            <Route path="*" element={<Login />} />
          ) : (
            <>
              {/* Operational Dashboard */}
              <Route path="/" element={<AdminDashboard />} />

              {/* Core Management Tools */}
              <Route path="/comment-management" element={<CommentManagement />} />
              <Route path="/ticket-management" element={<TicketManagement />} />

              {/* Product Management */}
              <Route path="/dashboard/products/add" element={<ProductCreationManagement />} />
              <Route path="/dashboard/products/:productId/edit" element={<ProductCreationManagement />} />

              {/* Settings & Diagnostics */}
              <Route path="/admin-settings" element={<AdminSettings />} />
              <Route path="/api-test" element={<ApiTest />} />

              {/* Everything else → Not Found */}
              <Route path="*" element={<NotFound />} />
            </>
          )}
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;  