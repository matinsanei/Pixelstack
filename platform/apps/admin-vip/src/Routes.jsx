import React from "react";
import { BrowserRouter, Routes as RouterRoutes, Route } from "react-router-dom";
import ScrollToTop from "components/ScrollToTop";
import ErrorBoundary from "components/ErrorBoundary";
// Add your imports here
import ExecutiveOverviewDashboard from "pages/executive-overview-dashboard";
import SalesAnalyticsDashboard from "pages/sales-analytics-dashboard";
import FinancialPerformanceDashboard from "pages/financial-performance-dashboard";
import OperationsCommandCenter from "pages/operations-command-center";
import CustomerIntelligenceHub from "pages/customer-intelligence-hub";
import ProductCatalogManagement from "pages/product-catalog-management";
import ApiTest from "pages/ApiTest";

// The component for creating and editing products
import ProductCreationManagement from "pages/product-creation-management";

// Comment Management
import CommentManagement from "pages/comment-management";

// Ticket Management
import TicketManagement from "pages/ticket-management";

import NotFound from "pages/NotFound";
import Login from "pages/Login";
import AdminSettings from "pages/admin-settings";

// ──────────────────────────────────────────────────────────
// Feature Flag — set to true to hide all admin content
// ──────────────────────────────────────────────────────────
const ADMIN_PANEL_HIDDEN = true;

// ──────────────────────────────────────────────────────────
// Temporary placeholder — shown when ADMIN_PANEL_HIDDEN is true
// ──────────────────────────────────────────────────────────
const UnderDevelopment = () => (
  <div className="min-h-screen bg-black flex items-center justify-center relative overflow-hidden">
    <div className="absolute inset-0 bg-gradient-to-br from-neutral-950 via-black to-neutral-950" />
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.05),transparent_50%)]" />

    <div className="relative z-10 text-center px-4">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/5 border border-white/10 mb-8 backdrop-blur-sm">
        <svg className="w-8 h-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>

      <h1 className="text-3xl font-semibold text-white mb-4 tracking-tight">
        Admin Panel
      </h1>

      <div className="w-24 h-1 bg-indigo-500/50 rounded-full mx-auto mb-6" />

      <p className="text-neutral-400 text-lg mb-8 max-w-md leading-relaxed">
        This section is currently under active development.
        <br />
        <span className="text-neutral-500 text-sm">
          PixelStack Enterprise — Administrative Console
        </span>
      </p>

      <a
        href="/admin-panel/"
        className="inline-flex items-center gap-2 px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-neutral-300 hover:text-white hover:bg-white/10 transition-all"
      >
        Return to Dashboard
      </a>
    </div>
  </div>
);

const Routes = () => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('pixelstack_admin_token') : null;

  // ──────────────────────────────────────────────────────────
  // When ADMIN_PANEL_HIDDEN is true, only the placeholder is shown
  // ──────────────────────────────────────────────────────────
  if (ADMIN_PANEL_HIDDEN) {
    return (
      <BrowserRouter
        basename="/admin-panel"
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true,
        }}
      >
        <ErrorBoundary>
          <RouterRoutes>
            <Route path="/login" element={<Login />} />
            {!token ? (
              <Route path="*" element={<Login />} />
            ) : (
              <Route path="*" element={<UnderDevelopment />} />
            )}
          </RouterRoutes>
        </ErrorBoundary>
      </BrowserRouter>
    );
  }

  // ──────────────────────────────────────────────────────────
  // Normal routing — when ADMIN_PANEL_HIDDEN is false
  // ──────────────────────────────────────────────────────────
  return (
    <BrowserRouter
      basename="/admin-panel"
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <ErrorBoundary>
        <ScrollToTop />
        <RouterRoutes>
          <Route path="/login" element={<Login />} />
          {!token ? (
            <Route path="*" element={<Login />} />
          ) : (
            <>
              <Route path="/" element={<ExecutiveOverviewDashboard />} />
              <Route path="/executive-overview-dashboard" element={<ExecutiveOverviewDashboard />} />
              <Route path="/sales-analytics-dashboard" element={<SalesAnalyticsDashboard />} />
              <Route path="/financial-performance-dashboard" element={<FinancialPerformanceDashboard />} />
              <Route path="/operations-command-center" element={<OperationsCommandCenter />} />
              <Route path="/customer-intelligence-hub" element={<CustomerIntelligenceHub />} />
              <Route path="/product-catalog-management" element={<ProductCatalogManagement />} />
              <Route path="/api-test" element={<ApiTest />} />
              <Route path="/admin-settings" element={<AdminSettings />} />
              <Route path="/comment-management" element={<CommentManagement />} />
              <Route path="/ticket-management" element={<TicketManagement />} />

              {/* --- New and Updated Routes for Product Management --- */}
              <Route path="/dashboard/products/add" element={<ProductCreationManagement />} />
              {/* <Route path="/dashboard/products/:productId" element={<ProductCreationManagement />} /> */}
              <Route path="/dashboard/products/:productId/edit" element={<ProductCreationManagement />} />
              {/* --- End of Changes --- */}

              <Route path="*" element={<NotFound />} />
            </>
          )}
        </RouterRoutes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default Routes;